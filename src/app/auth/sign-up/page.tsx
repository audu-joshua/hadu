import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { AuthForm } from "@/features/auth/components/auth-form";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Create a hadu. account.",
};

export default function SignUpPage() {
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
            An account is optional for discovering events. Organiser access is
            assigned by the hadu. team.
          </p>
          <AuthForm mode="sign-up" />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
