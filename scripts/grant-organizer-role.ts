import { loadEnvConfig } from "@next/env";
import { eq } from "drizzle-orm";
import { parseEnv } from "@neon/env";
import neonConfig from "../neon";
import { createDb } from "../src/server/db/client";
import {
  organizerMemberRoleEnum,
  organizerMembers,
  organizers,
} from "../src/server/db/schema";

const allowedBranches = new Set(["dev", "auth-dev"]);

function isOrganizerRole(
  role: string,
): role is (typeof organizerMemberRoleEnum.enumValues)[number] {
  return organizerMemberRoleEnum.enumValues.some((allowedRole) => allowedRole === role);
}

loadEnvConfig(process.cwd(), true);

async function grantOrganizerRole() {
  const [organizerSlug, userId, role] = process.argv.slice(2);
  if (!organizerSlug || !userId || !role || process.argv.length !== 5) {
    throw new Error(
      "Usage: npm run db:grant-organizer-role -- <organizer-slug> <user-id> <owner|admin|staff>",
    );
  }

  if (!isOrganizerRole(role)) {
    throw new Error("Role must be owner, admin, or staff.");
  }

  const branch = process.env.NEON_BRANCH;
  if (!branch || !allowedBranches.has(branch)) {
    throw new Error(
      "Role assignment is restricted to the Neon dev or auth-dev branch.",
    );
  }

  const { postgres } = parseEnv(neonConfig, ["DATABASE_URL"]);
  const database = createDb(postgres.databaseUrl);
  const [organizer] = await database
    .select({ id: organizers.id })
    .from(organizers)
    .where(eq(organizers.slug, organizerSlug))
    .limit(1);

  if (!organizer) {
    throw new Error(`No organizer found for slug "${organizerSlug}".`);
  }

  await database
    .insert(organizerMembers)
    .values({
      organizerId: organizer.id,
      userId,
      role,
    })
    .onConflictDoUpdate({
      target: [organizerMembers.organizerId, organizerMembers.userId],
      set: { role },
    });

  console.info(
    `Assigned ${role} access to organizer "${organizerSlug}" on branch "${branch}".`,
  );
}

grantOrganizerRole().catch((error: unknown) => {
  console.error("Organizer role assignment failed:", error);
  process.exitCode = 1;
});
