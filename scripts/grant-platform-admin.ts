import { loadEnvConfig } from "@next/env";
import { parseEnv } from "@neon/env";
import neonConfig from "../neon";
import { createTransactionalDb } from "../src/server/db/client";
import { adminAuditLogs, platformAdmins } from "../src/server/db/schema";

const allowedBranches = new Set(["dev", "auth-dev"]);

loadEnvConfig(process.cwd(), true);

async function grantPlatformAdmin() {
  const [userId] = process.argv.slice(2);
  if (!userId || process.argv.length !== 3 || userId.length > 200) {
    throw new Error(
      "Usage: npm run db:grant-platform-admin -- <signed-in-user-id>",
    );
  }

  const branch = process.env.NEON_BRANCH;
  if (!branch || !allowedBranches.has(branch)) {
    throw new Error(
      "Initial platform-admin grants are restricted to the Neon dev/auth-dev branches.",
    );
  }

  const { postgres } = parseEnv(neonConfig, ["DATABASE_URL"]);
  const database = createTransactionalDb(postgres.databaseUrl);
  try {
    await database.transaction(async (transaction) => {
      const [existingAdmin] = await transaction
        .select({ userId: platformAdmins.userId })
        .from(platformAdmins)
        .limit(1);
      if (existingAdmin) {
        throw new Error(
          "A platform admin already exists. The initial grant can only be used once.",
        );
      }

      const [admin] = await transaction
        .insert(platformAdmins)
        .values({
          userId,
          role: "super_admin",
          isBootstrap: true,
          grantedBy: "operator:development",
        })
        .onConflictDoNothing()
        .returning({ userId: platformAdmins.userId });

      if (!admin) {
        throw new Error(
          "Another initial admin grant was completed first. No additional admin was created.",
        );
      }

      await transaction.insert(adminAuditLogs).values({
        adminUserId: "operator:development",
        action: "platform_admin.bootstrap_granted",
        targetType: "platform_admin",
        targetId: userId,
        note: "Initial Super Admin granted by a development operator.",
      });
    });
  } finally {
    await database.$client.end();
  }

  console.info(
    `Granted initial Super Admin access on the ${branch} branch to the signed-in user.`,
  );
}

grantPlatformAdmin().catch((error: unknown) => {
  console.error("Platform admin grant failed:", error);
  process.exitCode = 1;
});
