import { loadEnvConfig } from "@next/env";
import { parseEnv } from "@neon/env";
import { defineConfig } from "drizzle-kit";
import neonConfig from "./neon";

loadEnvConfig(process.cwd(), true);

if (!["dev", "auth-dev"].includes(process.env.NEON_BRANCH ?? "")) {
  throw new Error(
    "Database migrations are restricted to the Neon dev/auth-dev branches. Check out one of those branches first.",
  );
}

const { postgres } = parseEnv(neonConfig, ["DATABASE_URL_UNPOOLED"]);

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: postgres.databaseUrlUnpooled },
  strict: true,
  verbose: true,
});
