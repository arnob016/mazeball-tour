import { sql } from "drizzle-orm";
import { index, sqliteTableCreator, uniqueIndex } from "drizzle-orm/sqlite-core";

export const createTable = sqliteTableCreator((name) => `mazeball-tour_${name}`);

export const scores = createTable(
  "score",
  (d) => ({
    id: d.integer({ mode: "number" }).primaryKey({ autoIncrement: true }),
    levelId: d.text({ length: 32 }).notNull(),
    name: d.text({ length: 16 }).notNull(),
    ticks: d.integer({ mode: "number" }).notNull(),
    ball: d.text({ length: 8 }).default("pom").notNull(),
    floors: d.integer({ mode: "number" }).default(0).notNull(), // endless runs
    turnSpeed: d.integer({ mode: "number" }).notNull(), // each speed has its own board
    rules: d.integer({ mode: "number" }).notNull(), // and so does each rules version
    createdAt: d.integer({ mode: "timestamp" }).default(sql`(unixepoch())`).notNull(),
  }),
  (t) => [
    uniqueIndex("score_owner").on(t.levelId, t.turnSpeed, t.rules, t.name),
    // In the order a board is shown, so reading one stops after ten rows.
    index("score_order").on(t.levelId, t.turnSpeed, t.rules, sql`${t.floors} desc`, t.ticks, t.createdAt),
  ],
);

/** A name belongs to the first Google account that posts under it. */
export const players = createTable("player", (d) => ({
  key: d.text({ length: 16 }).primaryKey(),
  name: d.text({ length: 16 }).notNull(),
  ownerHash: d.text("secretHash", { length: 64 }).notNull(), // hashed Google account
  banned: d.integer({ mode: "boolean" }).default(false).notNull(),
}));

/** An endless or daily run in progress, counted by the server. */
export const runs = createTable("run", (d) => ({
  id: d.text({ length: 36 }).primaryKey(),
  board: d.text({ length: 32 }).notNull(),
  seed: d.integer({ mode: "number" }).notNull(),
  turnSpeed: d.integer({ mode: "number" }).notNull(),
  rules: d.integer({ mode: "number" }).notNull(),
  floor: d.integer({ mode: "number" }).default(0).notNull(), // floors cleared
  hearts: d.integer({ mode: "number" }).notNull(),
  ticks: d.integer({ mode: "number" }).default(0).notNull(),
  ball: d.text({ length: 8 }).default("pom").notNull(),
  createdAt: d.integer({ mode: "number" }).notNull(), // milliseconds
}));

/** Request counters for the rate limit. */
export const hits = createTable("hit", (d) => ({
  key: d.text({ length: 80 }).primaryKey(),
  count: d.integer({ mode: "number" }).notNull(),
  expires: d.integer({ mode: "number" }).notNull(),
}));
