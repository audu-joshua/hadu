"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { authClient } from "@/lib/auth/client";

type AuthFormProps = {
  mode: "sign-in" | "sign-up";
  returnTo?: string;
};

export function AuthForm({ mode, returnTo }: AuthFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isSignUp = mode === "sign-up";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const name = String(formData.get("name") ?? "").trim();

    startTransition(async () => {
      try {
        const result = isSignUp
          ? await authClient.signUp.email({ name, email, password })
          : await authClient.signIn.email({ email, password });

        if (result.error) {
          setErrorMessage(
            result.error.message ?? "Authentication failed. Please try again.",
          );
          return;
        }

        router.replace(returnTo ?? "/account");
        router.refresh();
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "We could not complete your request. Please try again.",
        );
      }
    });
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      {isSignUp && (
        <label>
          <span>Name</span>
          <input
            autoComplete="name"
            maxLength={120}
            minLength={2}
            name="name"
            required
            type="text"
          />
        </label>
      )}
      <label>
        <span>Email address</span>
        <input
          autoComplete="email"
          maxLength={254}
          name="email"
          required
          type="email"
        />
      </label>
      <label>
        <span>Password</span>
        <input
          autoComplete={isSignUp ? "new-password" : "current-password"}
          minLength={8}
          name="password"
          required
          type="password"
        />
      </label>
      {errorMessage && (
        <p className="auth-error" role="alert">
          {errorMessage}
        </p>
      )}
      <button className="button-primary auth-submit" disabled={pending}>
        {pending
          ? isSignUp
            ? "Creating account..."
            : "Signing in..."
          : isSignUp
            ? "Create account"
            : "Sign in"}
      </button>
      <p className="auth-switch">
        {isSignUp ? "Already have an account?" : "New to hadu?"}{" "}
        <Link
          href={`${isSignUp ? "/auth/sign-in" : "/auth/sign-up"}${
            returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""
          }`}
        >
          {isSignUp ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}
