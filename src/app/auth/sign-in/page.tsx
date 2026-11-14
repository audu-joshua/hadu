import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { AuthForm } from "@/features/auth/components/auth-form";
import { getCreateEventReturnPath } from "@/features/auth/return-path";

type SignInPageProps = {
  searchParams: Promise<{ returnTo?: string | string[] }>;
};

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your hadu. account.",
};

export default function SignInPage({ searchParams }: SignInPageProps) {
  return (
    <Suspense fallback={<SignInFallback />}>
      <SignInContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SignInContent({ searchParams }: SignInPageProps) {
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
          <p className="section-kicker">Welcome back</p>
          <h1>Sign in to hadu.</h1>
          <p className="auth-intro">
            Sign in to manage your account and organiser access.
          </p>
          <AuthForm mode="sign-in" returnTo={returnTo} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function SignInFallback() {
  return (
    <>
      <SiteHeader />
      <main className="auth-page">
        <div aria-busy="true" className="auth-panel">
          <p className="section-kicker">Welcome back</p>
          <h1>Loading sign in…</h1>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
