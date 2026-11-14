import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { AuthForm } from "@/features/auth/components/auth-form";
import { getCreateEventReturnPath } from "@/features/auth/return-path";

type SignUpPageProps = {
  searchParams: Promise<{ returnTo?: string | string[] }>;
};

export const metadata: Metadata = {
  title: "Create an account",
  description: "Create a hadu. account.",
};

export default function SignUpPage({ searchParams }: SignUpPageProps) {
  return (
    <Suspense fallback={<SignUpFallback />}>
      <SignUpContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SignUpContent({ searchParams }: SignUpPageProps) {
  const { returnTo: requestedReturnTo } = await searchParams;
  const returnTo = getCreateEventReturnPath(requestedReturnTo);

  return (
    <>
      <SiteHeader />
      <main className="auth-page">
        <div className="auth-panel">
          <Link className="auth-back-link" href="/">
            Back to events
          </Link>
          <p className="section-kicker">Your next thing starts here</p>
          <h1>Create your account</h1>
          <p className="auth-intro">
            {returnTo
              ? "Your event draft is ready. Create an account to save it and continue."
              : "Create an account to save and manage your event drafts."}
          </p>
          <AuthForm mode="sign-up" returnTo={returnTo} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function SignUpFallback() {
  return (
    <>
      <SiteHeader />
      <main className="auth-page">
        <div aria-busy="true" className="auth-panel">
          <p className="section-kicker">Your next thing starts here</p>
          <h1>Loading account creation…</h1>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
