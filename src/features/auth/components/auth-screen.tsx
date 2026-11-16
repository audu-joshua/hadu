"use client";

import Link from "next/link";
import { useState } from "react";
import { HaduWordmark } from "@/components/hadu-wordmark";
import { AuthForm } from "./auth-form";

type AuthScreenProps = {
  initialMode: "sign-in" | "sign-up";
  returnTo?: string;
};

export function AuthScreen({ initialMode, returnTo }: AuthScreenProps) {
  const [mode, setMode] = useState(initialMode);
  const [showModeSwitch, setShowModeSwitch] = useState(true);
  const isSignUp = mode === "sign-up";

  return (
    <main className="auth-shell">
      <section className="auth-main">
        <Link aria-label="Back to events" className="auth-back-button" href="/">
          <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </Link>
        <div className="auth-content">
          {showModeSwitch && (
            <div
              aria-label="Account access"
              className="auth-mode-switch"
              role="group"
            >
              <button
                aria-pressed={!isSignUp}
                className="auth-mode-button"
                onClick={() => setMode("sign-in")}
                type="button"
              >
                Sign in
              </button>
              <button
                aria-pressed={isSignUp}
                className="auth-mode-button"
                onClick={() => setMode("sign-up")}
                type="button"
              >
                Create account
              </button>
            </div>
          )}
          <h1>{isSignUp ? "Join hadu." : "Welcome back."}</h1>
          <p className="auth-intro">
            {isSignUp
              ? returnTo
                ? "Your event draft is ready. Create an account to save it and continue."
                : "Create an account to save and manage your event drafts."
              : "Sign in to manage your account and organiser access."}
          </p>
          <AuthForm
            key={mode}
            mode={mode}
            onAuxiliaryFlowChange={(isActive) =>
              setShowModeSwitch(!isActive)
            }
            returnTo={returnTo}
          />
        </div>
      </section>
      <aside aria-label="Discover, connect, create" className="auth-art">
        <div aria-label="hadu." className="auth-art-wordmark">
          <HaduWordmark />
        </div>
        <p className="auth-art-caption">Discover. Connect. Create.</p>
      </aside>
    </main>
  );
}
