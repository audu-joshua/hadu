"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AppLoader } from "@/components/app-loader";
import { authClient } from "@/lib/auth/client";

export function SignOutButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function signOut() {
    setErrorMessage(null);
    startTransition(async () => {
      try {
        const result = await authClient.signOut();
        if (result.error) {
          setErrorMessage(
            result.error.message ?? "Sign out failed. Please try again.",
          );
          return;
        }

        router.replace("/");
        router.refresh();
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "We could not sign you out. Please try again.",
        );
      }
    });
  }

  return (
    <div className="sign-out-control">
      <button className="button-secondary" disabled={pending} onClick={signOut}>
        {pending ? (
          <>
            <AppLoader
              inline
              label="Signing out"
              size="tiny"
              variant="light"
            />
            Signing out...
          </>
        ) : (
          "Sign out"
        )}
      </button>
      {errorMessage && (
        <p className="auth-error" role="alert">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
