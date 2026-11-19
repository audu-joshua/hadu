"use client";

import Link from "next/link";
import {
  useCallback,
  useState,
  useSyncExternalStore,
} from "react";
import { HaduWordmark } from "@/components/hadu-wordmark";
import {
  EVENT_DRAFT_STORAGE_PREFIX,
  getCreateEventDraftContactEmail,
} from "@/features/events/create-event-draft";
import { AuthForm } from "./auth-form";

const DRAFT_EMAIL_PREFILL_ERROR = "\u0000error";

type AuthScreenProps = {
  initialMode: "sign-in" | "sign-up";
  returnTo?: string;
};

export function AuthScreen({ initialMode, returnTo }: AuthScreenProps) {
  const [mode, setMode] = useState(initialMode);
  const [showModeSwitch, setShowModeSwitch] = useState(true);
  const [email, setEmail] = useState("");
  const isSignUp = mode === "sign-up";
  const getDraftEmailSnapshot = useCallback(
    () => readEventDraftEmail(returnTo),
    [returnTo],
  );
  const draftEmailSnapshot = useSyncExternalStore(
    subscribeToDraftEmail,
    getDraftEmailSnapshot,
    () => "",
  );
  const draftEmailPrefillError =
    draftEmailSnapshot === DRAFT_EMAIL_PREFILL_ERROR;
  const formEmail =
    email ||
    (draftEmailPrefillError ? "" : draftEmailSnapshot);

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
                ? returnTo.startsWith("/dashboard/team/accept/")
                  ? "Create an account with the invited email address to join the event team."
                  : "Your event preview is saved. Create an account to return and submit it for review."
                : "Create an account to save and manage your event drafts."
              : returnTo?.startsWith("/dashboard/team/accept/")
                ? "Sign in with the email address that received the event team invitation."
                : returnTo
                  ? "Sign in to return to your event preview and submit it for review."
                : "Sign in to manage your account and organiser access."}
          </p>
          <AuthForm
            email={formEmail}
            key={mode}
            mode={mode}
            onAuxiliaryFlowChange={(isActive) =>
              setShowModeSwitch(!isActive)
            }
            onEmailChange={setEmail}
            returnTo={returnTo}
          />
          {draftEmailPrefillError && (
            <p className="auth-notice" role="status">
              We couldn’t prefill your email from this browser. Enter the email
              you used in your event details to continue.
            </p>
          )}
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

function readEventDraftEmail(returnTo: string | undefined) {
  const draftId = returnTo?.match(
    /^\/create-event\/review\/([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i,
  )?.[1];
  if (!draftId) {
    return "";
  }

  try {
    const storedDraft = window.localStorage.getItem(
      `${EVENT_DRAFT_STORAGE_PREFIX}${draftId}`,
    );
    if (!storedDraft) {
      return DRAFT_EMAIL_PREFILL_ERROR;
    }

    const email = getCreateEventDraftContactEmail(JSON.parse(storedDraft));
    return email ?? DRAFT_EMAIL_PREFILL_ERROR;
  } catch {
    return DRAFT_EMAIL_PREFILL_ERROR;
  }
}

function subscribeToDraftEmail(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}
