# Mazeball Tour

A browser game. You never touch the ball: turn the maze and let it fall where it
should. Gather the spirits, then reach the gate.

- 72 floors across twelve worlds of a town that started spinning, including
  lava, blizzard, deep sea, bomb-strewn and sky worlds with their own hazards.
- Eight balls that fall differently, each with a trick of its own.
- Endless mode: new mazes carved as you climb, three hearts. After a small first
  ring, worlds, sizes and shapes are up to chance, and deep floors can borrow a
  danger from another world.
- Daily run: five long rooms built from the date, the same for everyone. They
  use every mechanism between them; each has four spirits and four shrines.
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
    npm run campaign         # re-pick the floor seeds (only solvable ones)
    npm run typecheck
    npm run build

Controls: arrow keys or A/D to turn, 1 to 8 to pick a ball, R or Space to
retry, Esc to pause. On touch screens, hold the left or right half.

## Leaderboards

Times are replayed on the server; endless runs are counted as they happen.
`npm run scores -- list`, `remove <name>` or `ban <name>` to moderate.

Live at https://mazeball-tour.vercel.app (Vercel, deployed from GitHub, with a
Turso database). Saving scores needs Google sign-in; set these in `.env` and in
the Vercel project: `DATABASE_URL`, `DATABASE_AUTH_TOKEN`, `AUTH_SECRET`,
`AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`. The Google redirect address is
`/api/auth/callback/google` on each site.

    npm run db:push:live                 # only after a schema change
    npm run scores:live -- list          # moderate the live boards

Keep `reference/` and `*.webm` off the host.
