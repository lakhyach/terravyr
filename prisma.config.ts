import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: process.env.DOTENV_CONFIG_PATH || ".env.local" });
config();

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env.DATABASE_URL,
    // Prisma 7 reads the shadow database URL from this config for migration
    // diff operations. Never fall back to DATABASE_URL: using the primary
    // database as its own shadow database is unsafe and makes migration status
    // fail before it can report the actual state.
    shadowDatabaseUrl: process.env.DATABASE_SHADOW_URL,
  },
});
