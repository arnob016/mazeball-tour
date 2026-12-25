// Who may post, and how often.
import { createHash } from "node:crypto";

import { TRPCError } from "@trpc/server";
import { and, eq, lt, sql } from "drizzle-orm";

import { nameKey, nameProblem, tidyName } from "~/game/names";
import type { db as database } from "~/server/db";
import { hits, players, runs } from "~/server/db/schema";

type Db = typeof database;

const sha = (text: string) => createHash("sha256").update(text).digest("hex");

/**
 * The visitor's address, hashed. These headers are trustworthy behind Vercel or
 * a proxy that sets them; a bare server would let a visitor fake them.
 */
const visitor = (headers: Headers) =>
  sha(`mazeball:${headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local"}`).slice(0, 32);

/** At most `most` of this kind of request from one visitor in each window. */
export async function limit(db: Db, headers: Headers, kind: string, most: number, seconds: number) {
  const now = Date.now();
  const window = Math.floor(now / (seconds * 1000));
  const [row] = await db
    .insert(hits)
    .values({ key: `${kind}:${visitor(headers)}:${window}`, count: 1, expires: (window + 1) * seconds * 1000 })
    .onConflictDoUpdate({ target: hits.key, set: { count: sql`${hits.count} + 1` } })
    .returning({ count: hits.count });
  if (row!.count > most) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Too many tries. Wait a little." });
}

/** Clear out counters and abandoned runs. */
export async function sweep(db: Db) {
  await db.delete(hits).where(lt(hits.expires, Date.now()));
  await db.delete(runs).where(lt(runs.createdAt, Date.now() - 86_400_000));
}

/** Check the name and that this account owns it, claiming it if it is free. */
export async function claim(db: Db, headers: Headers, raw: string, account: string) {
  const owner = sha(`google:${account}`);
  // A ban follows the account, whatever name it tries next.
  const [banned] = await db.select().from(players).where(and(eq(players.ownerHash, owner), eq(players.banned, true)));
  if (banned) throw new TRPCError({ code: "FORBIDDEN", message: "This account has been blocked." });
  const problem = nameProblem(raw);
  if (problem) throw new TRPCError({ code: "BAD_REQUEST", message: problem });
  const name = tidyName(raw);
  const key = nameKey(name);
  let [player] = await db.select().from(players).where(eq(players.key, key));
  if (!player) {
    // New names are rationed, so one visitor cannot sit on all of them.
    await limit(db, headers, "claim", 10, 86_400);
    await db.insert(players).values({ key, name, ownerHash: owner }).onConflictDoNothing();
    [player] = await db.select().from(players).where(eq(players.key, key));
  }
  if (player!.ownerHash !== owner) throw new TRPCError({ code: "FORBIDDEN", message: "That name is taken. Pick another." });
  if (player!.banned) throw new TRPCError({ code: "FORBIDDEN", message: "That name has been blocked." });
  return player!.name;
}
