import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AppLoader } from "@/components/app-loader";
import {
  getCurrentUser,
  isInitialPlatformAdminEmail,
  isPlatformAdmin,
} from "@/server/auth/authorization";

export const metadata: Metadata = {
  title: "Set up platform admin access",
  robots: { index: false, follow: false },
};

export default function AdminSetupPage() {
  return (
    <Suspense
      fallback={
        <main>
          <AppLoader
            className="app-loader--screen"
            label="Loading platform admin setup"
          />
        </main>
      }
    >
      <AdminSetupContent />
    </Suspense>
  );
}

async function AdminSetupContent() {
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/sign-in");
  }
  if (await isPlatformAdmin(user.id)) {
    redirect("/admin");
  }
  if (!isInitialPlatformAdminEmail(user.email)) {
    notFound();
  }

  const isProductionBranch = process.env.NEON_BRANCH === "production";
  const grantCommand = isProductionBranch
    ? `npm run db:grant-platform-admin:production -- ${user.id} --confirm-production`
    : `npm run db:grant-platform-admin -- ${user.id}`;

  return (
    <main className="dashboard-page admin-page">
      <div className="dashboard-content">
        <header className="dashboard-heading">
          <div>
            <p className="section-kicker">Platform admin setup</p>
            <h1>Grant initial admin access</h1>
            <p>
              Confirm the signed-in account below is the intended Super Admin,
              then run the one-time command from the project directory.
            </p>
          </div>
          <Link className="dashboard-event-action" href="/dashboard">
            Organizer dashboard
          </Link>
        </header>

        <section aria-label="Signed-in account" className="admin-setup-card">
          <p>
            <strong>Signed in as</strong>
            <span>{user.email}</span>
          </p>
          <p>
            <strong>User ID</strong>
            <code>{user.id}</code>
          </p>
          <p className="admin-setup-warning">
            Only run the grant command if the email above is exactly
            empire4josh@gmail.com. This one-time grant is restricted to the{" "}
            {isProductionBranch ? "production" : "development"} database and
            refuses to run after an initial admin has been added.
          </p>
          <pre>
            <code>{grantCommand}</code>
          </pre>
        </section>
      </div>
    </main>
  );
}
