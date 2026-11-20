import { existsSync } from "node:fs";
import { join } from "node:path";
import { loadEnvConfig } from "@next/env";
import { parseEnv } from "@neon/env";
import neonConfig from "../neon";
import { createTransactionalDb } from "../src/server/db/client";
import { adminAuditLogs, platformAdmins } from "../src/server/db/schema";
import { INITIAL_PLATFORM_ADMIN_EMAIL } from "../src/server/auth/initial-platform-admin";

const productionEnvPath = join(process.cwd(), ".env.production.local");

async function grantProductionPlatformAdmin() {
  const [userId, confirmation] = process.argv.slice(2);
  if (
    !userId ||
    confirmation !== "--confirm-production" ||
    process.argv.length !== 4 ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      userId,
    )
  ) {
    throw new Error(
      "Usage: npm run db:grant-platform-admin:production -- <production-user-id> --confirm-production",
    );
  }

  if (!existsSync(productionEnvPath)) {
    throw new Error(
      "Production bootstrap requires a local .env.production.local file.",
    );
  }

  delete process.env.DATABASE_URL;
  delete process.env.NEON_BRANCH;
  const { loadedEnvFiles } = loadEnvConfig(process.cwd(), false);
  const productionEnv = loadedEnvFiles.find(
    ({ path }) => path === ".env.production.local",
  );
  if (
    productionEnv?.env.NEON_BRANCH !== "production" ||
    !productionEnv.env.DATABASE_URL
  ) {
    throw new Error(
      ".env.production.local must define NEON_BRANCH=production and DATABASE_URL.",
    );
  }

  process.env.NEON_BRANCH = productionEnv.env.NEON_BRANCH;
  process.env.DATABASE_URL = productionEnv.env.DATABASE_URL;

  const branch = process.env.NEON_BRANCH;
  const { postgres } = parseEnv(neonConfig, ["DATABASE_URL"]);
  const database = createTransactionalDb(postgres.databaseUrl);

  try {
    const authUserResult = await database.$client.query<{ email: string }>(
      'SELECT "email" FROM neon_auth."user" WHERE "id" = $1 LIMIT 1',
      [userId],
    );
    const authUser = authUserResult.rows[0];
    if (
      !authUser ||
      authUser.email.trim().toLowerCase() !== INITIAL_PLATFORM_ADMIN_EMAIL
    ) {
      throw new Error(
        "The production user ID must belong to the configured initial platform-admin account.",
      );
    }

    await database.transaction(async (transaction) => {
      const [existingAdmin] = await transaction
        .select({ userId: platformAdmins.userId })
        .from(platformAdmins)
        .limit(1);
      if (existingAdmin) {
        throw new Error(
          "A platform admin already exists on production. Use the existing admin workflow instead of bootstrap.",
        );
      }

      const [admin] = await transaction
        .insert(platformAdmins)
        .values({
          userId,
          role: "super_admin",
          isBootstrap: true,
          grantedBy: "operator:production-bootstrap",
        })
        .onConflictDoNothing()
        .returning({ userId: platformAdmins.userId });

      if (!admin) {
        throw new Error(
          "The production bootstrap grant was not created; no additional admin was added.",
        );
      }

      await transaction.insert(adminAuditLogs).values({
        adminUserId: "operator:production-bootstrap",
        action: "platform_admin.bootstrap_granted",
        targetType: "platform_admin",
        targetId: userId,
        note: "Initial Super Admin granted by an authorized production operator.",
      });
    });
  } finally {
    await database.$client.end();
  }

  console.info(
    `Granted initial Super Admin access on the ${branch} branch to the verified initial-admin account.`,
  );
}

grantProductionPlatformAdmin().catch((error: unknown) => {
  console.error("Production platform admin grant failed:", error);
  process.exitCode = 1;
});
