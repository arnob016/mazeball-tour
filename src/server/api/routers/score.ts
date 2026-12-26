import { randomInt, randomUUID } from "node:crypto";

import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { BALL_IDS, type BallId } from "~/game/balls";
import { buildDaily, DAILY_FLOORS } from "~/game/daily";
import { buildFloor, dailyId, dailySeed, HEARTS, MAX_ATTEMPTS } from "~/game/endless";
import { findEntry } from "~/game/levels";
import { KNOWN_BALLS } from "~/game/plans";
import { pickAttempt } from "~/game/pick";
import { MAX_RUNS, MAX_TICKS, simulate } from "~/game/replay";
import { ENDLESS_RULES, RULES } from "~/game/rules";
import { HZ, TURN_SPEEDS } from "~/game/sim";
import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { accountId, signInReady } from "~/server/auth";
import { runs, scores } from "~/server/db/schema";
import { claim, limit, sweep } from "~/server/guard";

const board = z.string().max(32);
const name = z.string().max(40);
const ball = z.enum(BALL_IDS as [BallId, ...BallId[]]);
const turnSpeed = z.number().refine((v) => (TURN_SPEEDS as readonly number[]).includes(v));
const runId = z.string().uuid();
const replay = z
  .array(z.tuple([z.union([z.literal(-1), z.literal(0), z.literal(1)]), z.number().int().min(1).max(MAX_TICKS)]))
  .max(MAX_RUNS);

const bad = (message: string) => new TRPCError({ code: "BAD_REQUEST", message });
/** A page left open across an update must not post under the new rules. */
const fresh = (rules: number, current: number) => {
  if (rules !== current) throw bad("The game has been updated. Reload the page.");
};

/** Scores are kept for Google accounts only; guests just play. */
const signedIn = async () => {
  const account = await accountId();
  if (!account) throw new TRPCError({ code: "UNAUTHORIZED", message: "Sign in with Google to save scores." });
  return account;
};

export const scoreRouter = createTRPCRouter({
  me: publicProcedure.query(async () => ({ ready: signInReady, signedIn: !!(await accountId()) })),

  top: publicProcedure.input(z.object({ board, turnSpeed })).query(({ ctx, input }) =>
    ctx.db
      .select({ name: scores.name, ticks: scores.ticks, ball: scores.ball, floors: scores.floors })
      .from(scores)
      .where(and(eq(scores.levelId, input.board), eq(scores.turnSpeed, input.turnSpeed), eq(scores.rules, findEntry(input.board) ? RULES : ENDLESS_RULES)))
      .orderBy(desc(scores.floors), asc(scores.ticks), asc(scores.createdAt))
      .limit(10),
  ),

  // A campaign floor. The client sends what it pressed, never a time.
  submit: publicProcedure
    .input(z.object({ levelId: board, name, ball, replay, turnSpeed, rules: z.number() }))
    .mutation(async ({ ctx, input }) => {
      fresh(input.rules, RULES);
      const account = await signedIn();
      await limit(ctx.db, ctx.headers, "post", 20, 60);
      const entry = findEntry(input.levelId);
      if (!entry) throw new TRPCError({ code: "NOT_FOUND", message: "No such level." });
      // Only the balls the floor offers: a later one would break its board.
      if (!KNOWN_BALLS[entry.level.stop].includes(input.ball)) throw bad("That ball is not on this floor.");
      const result = simulate(entry.level, input.replay, input.ball, input.turnSpeed);
      if (result.status !== "won") throw bad("That run does not finish the level.");
      const owner = await claim(ctx.db, ctx.headers, input.name, account);
      await ctx.db
        .insert(scores)
        .values({ levelId: input.levelId, name: owner, ticks: result.tick, ball: input.ball, turnSpeed: input.turnSpeed, rules: RULES })
        .onConflictDoUpdate({
          target: [scores.levelId, scores.turnSpeed, scores.rules, scores.name],
          set: { ticks: result.tick, ball: input.ball },
          setWhere: sql`${result.tick} < ${scores.ticks}`,
        });
      return { ticks: result.tick };
    }),

  // An endless or daily run is counted as it happens: the server chooses the
  // floors, and is told of every floor cleared and every heart lost.
  startRun: publicProcedure.input(z.object({ board, turnSpeed, rules: z.number() })).mutation(async ({ ctx, input }) => {
    fresh(input.rules, ENDLESS_RULES);
    await limit(ctx.db, ctx.headers, "start", 20, 60);
    let seed = randomInt(1, 1_000_000_000);
    if (input.board !== "endless") {
      if (input.board !== dailyId()) throw bad("That daily run is closed.");
      seed = dailySeed(input.board);
    }
    await sweep(ctx.db);
    const id = randomUUID();
    const now = Date.now();
    await ctx.db.insert(runs).values({ id, board: input.board, seed, turnSpeed: input.turnSpeed, rules: ENDLESS_RULES, hearts: HEARTS, createdAt: now });
    return { runId: id, seed };
  }),

  loseHeart: publicProcedure
    .input(z.object({ runId, floor: z.number().int().min(0), hearts: z.number().int().min(1).max(HEARTS) }))
    .mutation(async ({ ctx, input }) => {
      await limit(ctx.db, ctx.headers, "play", 240, 60);
      // Guarded by the count before, so a repeated message costs one heart only.
      await ctx.db
        .update(runs)
        .set({ hearts: input.hearts - 1 })
        .where(and(eq(runs.id, input.runId), eq(runs.floor, input.floor), eq(runs.hearts, input.hearts)));
    }),

  clearFloor: publicProcedure
    .input(z.object({ runId, floor: z.number().int().min(0).max(999), attempt: z.number().int().min(0).max(MAX_ATTEMPTS - 1), ball, replay }))
    .mutation(async ({ ctx, input }) => {
      await limit(ctx.db, ctx.headers, "play", 240, 60);
      const [run] = await ctx.db.select().from(runs).where(eq(runs.id, input.runId));
      if (!run || run.rules !== ENDLESS_RULES) throw bad("That run is no longer open.");
      if (input.floor < run.floor) return; // already counted
      if (input.floor > run.floor || run.hearts < 1) throw bad("The run is out of step.");
      const daily = run.board !== "endless";
      if (daily && input.floor >= DAILY_FLOORS) throw bad("The daily run is over.");
      // Every daily room starts as Core; its shrines do the changing.
      if (daily && input.ball !== "pom") throw bad("The daily run starts as Core.");
      // Another carving is only allowed if it is the one the game would choose.
      if (input.attempt > 0 && input.attempt !== pickAttempt(run.seed, input.floor, daily)) throw bad("Those are not this run's floors.");
      const level = (daily ? buildDaily : buildFloor)(run.seed, input.floor, input.attempt);
      const result = level && simulate(level, input.replay, input.ball, run.turnSpeed);
      if (result?.status !== "won") throw bad(`Floor ${input.floor + 1} does not check out.`);
      // Nobody plays a run in less time than its floors add up to. (Counted over
      // the whole run, so messages arriving late in a bunch are still fine.)
      if (Date.now() - run.createdAt < ((run.ticks + result.tick) / HZ) * 900) throw bad("That was faster than the clock.");
      await ctx.db
        .update(runs)
        .set({
          floor: run.floor + 1,
          hearts: result.charm ? Math.min(HEARTS, run.hearts + 1) : run.hearts,
          ticks: run.ticks + result.tick,
          ball: run.floor === 0 ? input.ball : run.ball,
        })
        .where(and(eq(runs.id, run.id), eq(runs.floor, run.floor)));
    }),

  postRun: publicProcedure.input(z.object({ runId, name })).mutation(async ({ ctx, input }) => {
    const account = await signedIn();
    await limit(ctx.db, ctx.headers, "post", 20, 60);
    const [run] = await ctx.db.select().from(runs).where(eq(runs.id, input.runId));
    if (!run || run.rules !== ENDLESS_RULES || !run.floor) throw bad("There is no finished floor to post.");
    const owner = await claim(ctx.db, ctx.headers, input.name, account);
    const { floor: floors, ticks } = run;
    await ctx.db
      .insert(scores)
      .values({ levelId: run.board, name: owner, ticks, floors, ball: run.ball, turnSpeed: run.turnSpeed, rules: ENDLESS_RULES })
      .onConflictDoUpdate({
        target: [scores.levelId, scores.turnSpeed, scores.rules, scores.name],
        set: { ticks, floors, ball: run.ball },
        setWhere: sql`${floors} > ${scores.floors} or (${floors} = ${scores.floors} and ${ticks} < ${scores.ticks})`,
      });
    // A run is posted once.
    await ctx.db.delete(runs).where(eq(runs.id, run.id));
    return { ticks, floors };
  }),
});
