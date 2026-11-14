import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import {
  getCurrentUser,
  getOrganizerMemberships,
} from "@/server/auth/authorization";

export default function AccountPage() {
  return (
    <>
      <SiteHeader />
      <main className="account-page">
        <Suspense fallback={<p className="account-loading">Loading account…</p>}>
          <AccountDetails />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function AccountDetails() {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    return (
      <section className="account-card">
        <p className="section-kicker">Your account</p>
        <h1>Please sign in</h1>
        <Link className="button-primary" href="/auth/sign-in">
          Sign in
        </Link>
      </section>
    );
  }

  const memberships = await getOrganizerMemberships(user.id);

  return (
    <section className="account-card">
      <p className="section-kicker">Your hadu. account</p>
      <h1>Hello, {user.name}</h1>
      <p className="account-email">{user.email}</p>
      <p className="account-id">
        Account ID: <code>{user.id}</code>
      </p>
      <div className="account-organizers">
        <h2>Organiser access</h2>
        {memberships.length === 0 ? (
          <>
            <p>
              Create an event to set up your organiser profile. New events stay
              private until they are reviewed.
            </p>
            <Link className="button-primary" href="/create-event">
              Create an event
            </Link>
          </>
        ) : (
          <ul>
            {memberships.map((membership) => (
              <li key={membership.organizerId}>
                <div>
                  <strong>{membership.organizerName}</strong>
                  <span>{membership.organizerSlug}</span>
                </div>
                <span className="role-pill">{membership.role}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <SignOutButton />
    </section>
  );
}
