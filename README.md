# Mazeball Tour

A browser game. You never touch the ball: turn the maze and let it fall where it
should. Gather the spirit wisps, then reach the gate.

- 60 floors across ten worlds of a town that started spinning, including lava,
  blizzard, deep sea and last-hour worlds with their own hazards.
- Six balls that fall differently, each able to pass a wall the others cannot.
- Endless mode: new mazes carved as you climb, three hearts.
- Daily run: the same endless floors for everyone on a date.
- Leaderboards that replay every run on the server.

T3 app (Next.js, tRPC, Drizzle, Tailwind) with three.js rendering and a local
SQLite database.

## Run it

    npm install
    cp .env.example .env     # first time only
    npm run db:push          # creates or updates db.sqlite
    npm run dev              # http://localhost:3000

## Check it

    npm test                 # rules, wall kinds, stored winning runs
    npm run campaign         # re-pick the 60 floor seeds (only solvable ones)
    npm run typecheck
    npm run build

Controls: arrow keys or A/D to turn, 1 to 6 to pick a ball, R or Space to
retry, Esc to pause. On touch screens, hold the left or right half.

## Leaderboards

Times are replayed on the server; endless runs are counted as they happen.
`npm run scores -- list`, `remove <name>` or `ban <name>` to moderate.

Live at https://mazeball-tour-ashy.vercel.app (Vercel, with a Turso database).
Put the online `DATABASE_URL` and `DATABASE_AUTH_TOKEN` in
`.env.production.local`, then:

    npm run db:push:live                 # only after a schema change
    vercel deploy --prod                 # publish
    npm run scores:live -- list          # moderate the live boards

Keep `reference/` and `*.webm` off the host.
