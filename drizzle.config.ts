import { loadEnvConfig } from "@next/env";
import { parseEnv } from "@neon/env";
import { defineConfig } from "drizzle-kit";
import neonConfig from "./neon";

const allowProductionMigrations =
  process.env.ALLOW_PRODUCTION_MIGRATIONS === "true";

loadEnvConfig(process.cwd(), !allowProductionMigrations, undefined, true);

const migrationBranch = process.env.NEON_BRANCH ?? "";
if (
  allowProductionMigrations
    ? migrationBranch !== "production"
    : !["dev", "auth-dev"].includes(migrationBranch)
) {
  throw new Error(
    allowProductionMigrations
      ? "Production migrations require NEON_BRANCH=production."
      : "Database migrations are restricted to the Neon dev/auth-dev branches. Check out one of those branches first.",
  );
}

const { postgres } = parseEnv(neonConfig, ["DATABASE_URL_UNPOOLED"]);
if (
  allowProductionMigrations &&
  new URL(postgres.databaseUrlUnpooled).hostname.includes("-pooler")
) {
  throw new Error("Production migrations require a direct, unpooled database URL.");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: postgres.databaseUrlUnpooled },
  strict: true,
  verbose: true,
});
