import { type Config } from "drizzle-kit";

import { env } from "~/env";

export default {
  schema: "./src/server/db/schema.ts",
  // A token means a hosted (Turso) database; without one it is a local file.
  ...(env.DATABASE_AUTH_TOKEN
    ? { dialect: "turso" as const, dbCredentials: { url: env.DATABASE_URL, authToken: env.DATABASE_AUTH_TOKEN } }
    : { dialect: "sqlite" as const, dbCredentials: { url: env.DATABASE_URL } }),
  tablesFilter: ["mazeball-tour_*"],
} satisfies Config;
