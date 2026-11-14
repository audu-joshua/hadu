import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { getCreateEventReturnPath } from "@/features/auth/return-path";
import { getCurrentUser } from "@/server/auth/authorization";

type AccountPageProps = {
  searchParams: Promise<{ continueTo?: string | string[] }>;
};

export default function AccountPage({ searchParams }: AccountPageProps) {
  return (
    <>
      <SiteHeader />
      <main className="account-page">
        <Suspense fallback={<p className="account-loading">Loading account…</p>}>
          <AccountDetails searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function AccountDetails({ searchParams }: AccountPageProps) {
  await connection();
  const [{ continueTo: requestedContinueTo }, user] = await Promise.all([
    searchParams,
    getCurrentUser(),
  ]);
  const continueTo = getCreateEventReturnPath(requestedContinueTo);

  if (!user) {
    return (
      <section className="account-card">
        <p className="section-kicker">Your account</p>
        <h1>Sign in to continue</h1>
        <p className="account-email">
          Create an account or sign in to continue with hadu.
        </p>
        <Link className="button-primary" href="/auth/sign-in">
          Sign in
        </Link>
      </section>
    );
  }

  return (
    <section className="account-card">
      <p className="section-kicker">Your hadu. account</p>
      <h1>Welcome to hadu.</h1>
      <p className="account-email">
        You&apos;re signed in as <strong>{user.email}</strong>. Your dashboard is
        coming soon.
      </p>
      {continueTo ? (
        <Link className="button-primary" href={continueTo}>
          Continue with your event
        </Link>
      ) : (
        <Link className="button-primary" href="/create-event">
          Create an event
        </Link>
      )}
      <SignOutButton />
    </section>
  );
}
