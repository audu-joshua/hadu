"use client";

import Link from "next/link";
import { authClient } from "@/lib/auth/client";

export function AuthNavigation() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return (
      <span className="header-auth-placeholder" aria-hidden="true">
        Account
      </span>
    );
  }

  if (!session?.user) {
    return (
      <span className="header-auth">
        <Link href="/auth/sign-in">Sign in</Link>
        <Link className="header-sign-up" href="/auth/sign-up">
          Join
        </Link>
      </span>
    );
  }

  return (
    <Link className="header-account-link" href="/dashboard">
      Dashboard
    </Link>
  );
}
