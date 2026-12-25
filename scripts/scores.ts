// Look after the boards.
//   npm run scores -- list [board]
//   npm run scores -- remove <name>   take their scores down
//   npm run scores -- ban <name>      and stop that account posting again
// Works on whatever DATABASE_URL in .env points at.
import { createClient } from "@libsql/client";
import { nameKey } from "../src/game/names.ts";

const db = createClient({ url: process.env.DATABASE_URL!, authToken: process.env.DATABASE_AUTH_TOKEN || undefined });
const [command, target = ""] = process.argv.slice(2);
const scores = '"mazeball-tour_score"';

if (command === "list") {
  const { rows } = await db.execute({
    sql: `select levelId, turnSpeed, rules, name, floors, ticks from ${scores} ${target ? "where levelId = ?" : ""} order by levelId, turnSpeed, floors desc, ticks`,
    args: target ? [target] : [],
  });
  for (const r of rows) console.log(r.levelId, `speed ${r.turnSpeed}`, `rules ${r.rules}`, r.name, r.floors ? `${r.floors} floors` : "", `${(Number(r.ticks) / 120).toFixed(3)}s`);
  console.log(`${rows.length} score(s)`);
} else if ((command === "remove" || command === "ban") && target) {
  const key = nameKey(target);
  const player = (await db.execute({ sql: 'select name from "mazeball-tour_player" where key = ?', args: [key] })).rows[0];
  if (!player) console.log(`Nobody has posted as "${target}".`);
  else {
    const gone = await db.execute({ sql: `delete from ${scores} where name = ?`, args: [player.name!] });
    if (command === "ban") await db.execute({ sql: 'update "mazeball-tour_player" set banned = 1 where key = ?', args: [key] });
    console.log(`Removed ${gone.rowsAffected} score(s) by ${String(player.name)}${command === "ban" ? " and blocked the account" : ""}.`);
  }
} else console.log("Use: list [board] | remove <name> | ban <name>");
db.close();
