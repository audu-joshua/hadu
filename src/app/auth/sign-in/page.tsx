import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { AuthForm } from "@/features/auth/components/auth-form";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your hadu. account.",
};

export default function SignInPage() {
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
          <AuthForm mode="sign-in" />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
