"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { AppLoader } from "@/components/app-loader";
import { authClient } from "@/lib/auth/client";

type AuthFormProps = {
  mode: "sign-in" | "sign-up";
  returnTo?: string;
};

type AuthFieldName = "name" | "email" | "password";
type AuthFieldErrors = Partial<Record<AuthFieldName, string>>;

export function AuthForm({ mode, returnTo }: AuthFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});
  const [passwordVisible, setPasswordVisible] = useState(false);
  const isSignUp = mode === "sign-up";

  function getFieldError(name: AuthFieldName, value: string) {
    if (name === "name") {
      if (!value.trim()) {
        return "Enter your name.";
      }
      if (value.trim().length < 2) {
        return "Name must be at least 2 characters.";
      }
    }

    if (name === "email") {
      if (!value.trim()) {
        return "Enter your email address.";
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
        return "Enter a valid email address.";
      }
    }

    if (name === "password") {
      if (!value) {
        return "Enter your password.";
      }
      if (value.length < 8) {
        return "Password must be at least 8 characters.";
      }
    }

    return undefined;
  }

  function updateFieldError(name: AuthFieldName, value: string) {
    setFieldErrors((current) => {
      if (!current[name]) {
        return current;
      }

      return { ...current, [name]: getFieldError(name, value) };
    });
  }

  function setFieldError(name: AuthFieldName, value: string) {
    setFieldErrors((current) => ({
      ...current,
      [name]: getFieldError(name, value),
    }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const nextFieldErrors: AuthFieldErrors = {
      ...(isSignUp ? { name: getFieldError("name", name) } : {}),
      email: getFieldError("email", email),
      password: getFieldError("password", password),
    };

    setFieldErrors(nextFieldErrors);
    if (Object.values(nextFieldErrors).some(Boolean)) {
      return;
    }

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

        const destination = returnTo
          ? `/dashboard?continueTo=${encodeURIComponent(returnTo)}`
          : "/dashboard";
        router.replace(destination);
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
    <form className="auth-form" noValidate onSubmit={handleSubmit}>
      {isSignUp && (
        <label>
          <span>Name</span>
          <input
            aria-describedby={fieldErrors.name ? "auth-name-error" : undefined}
            aria-invalid={Boolean(fieldErrors.name)}
            autoComplete="name"
            maxLength={120}
            minLength={2}
            name="name"
            onBlur={(event) =>
              setFieldError("name", event.currentTarget.value)
            }
            onChange={(event) =>
              updateFieldError("name", event.currentTarget.value)
            }
            required
            type="text"
          />
          {fieldErrors.name && (
            <span className="auth-field-error" id="auth-name-error" role="alert">
              {fieldErrors.name}
            </span>
          )}
        </label>
      )}
      <label>
        <span>Email address</span>
        <input
          aria-describedby={
            fieldErrors.email ? "auth-email-error" : undefined
          }
          aria-invalid={Boolean(fieldErrors.email)}
          autoComplete="email"
          maxLength={254}
          name="email"
          onBlur={(event) =>
            setFieldError("email", event.currentTarget.value)
          }
          onChange={(event) =>
            updateFieldError("email", event.currentTarget.value)
          }
          required
          type="email"
        />
        {fieldErrors.email && (
          <span className="auth-field-error" id="auth-email-error" role="alert">
            {fieldErrors.email}
          </span>
        )}
      </label>
      <div className="auth-password-field">
        <label htmlFor="auth-password">Password</label>
        <div className="auth-password-control">
          <input
            aria-describedby={
              fieldErrors.password ? "auth-password-error" : undefined
            }
            aria-invalid={Boolean(fieldErrors.password)}
            autoComplete={isSignUp ? "new-password" : "current-password"}
            id="auth-password"
            minLength={8}
            name="password"
            onBlur={(event) =>
              setFieldError("password", event.currentTarget.value)
            }
            onChange={(event) =>
              updateFieldError("password", event.currentTarget.value)
            }
            required
            type={passwordVisible ? "text" : "password"}
          />
          <button
            aria-label={passwordVisible ? "Hide password" : "Show password"}
            aria-pressed={passwordVisible}
            className="auth-password-toggle"
            onClick={() => setPasswordVisible((visible) => !visible)}
            type="button"
          >
            <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
              <path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" />
              <circle cx="12" cy="12" r="2.5" />
              <path
                className={`auth-password-slash${passwordVisible ? " is-hidden" : ""}`}
                d="m4 4 16 16"
              />
            </svg>
          </button>
        </div>
        {fieldErrors.password && (
          <span
            className="auth-field-error"
            id="auth-password-error"
            role="alert"
          >
            {fieldErrors.password}
          </span>
        )}
      </div>
      {errorMessage && (
        <p className="auth-error" role="alert">
          {errorMessage}
        </p>
      )}
      <button className="button-primary auth-submit" disabled={pending}>
        {pending
          ? (
            <>
              <AppLoader
                inline
                label={isSignUp ? "Creating account" : "Signing in"}
                size="tiny"
                variant="dark"
              />
              {isSignUp ? "Creating account..." : "Signing in..."}
            </>
          )
          : isSignUp
            ? "Create account"
            : "Sign in"}
      </button>
    </form>
  );
}
