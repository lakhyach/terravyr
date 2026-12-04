import { existsSync } from "node:fs";
import { config } from "dotenv";

const envFile = process.env.ENV_FILE || ".env.local";

if (!process.env.SKIP_ENV_FILE && existsSync(envFile)) {
  config({ path: envFile, override: false, quiet: true });
}
