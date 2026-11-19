"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { ButtonSpinner } from "@/components/button-spinner";
import { getAuthenticatedDestination } from "@/features/auth/return-path";
import { authClient } from "@/lib/auth/client";

type AuthFormProps = {
  email: string;
  mode: "sign-in" | "sign-up";
  onAuxiliaryFlowChange: (isActive: boolean) => void;
  onEmailChange: (email: string) => void;
  returnTo?: string;
};

type AuthFieldName = "name" | "email" | "password";
type AuthFieldErrors = Partial<Record<AuthFieldName, string>>;
type AuthStep =
  | "credentials"
  | "verify-sign-up"
  | "request-password-reset"
  | "reset-password";

export function AuthForm({
  email,
  mode,
  onAuxiliaryFlowChange,
  onEmailChange,
  returnTo,
}: AuthFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [googlePending, setGooglePending] = useState(false);
  const [step, setStep] = useState<AuthStep>("credentials");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [signupPassword, setSignupPassword] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(() =>
    Array.from({ length: 6 }, () => ""),
  );
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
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

  function setAuxiliaryStep(nextStep: AuthStep) {
    setErrorMessage(null);
    setNotice(null);
    setOtpDigits(Array.from({ length: 6 }, () => ""));
    setStep(nextStep);
    onAuxiliaryFlowChange(nextStep !== "credentials");
  }

  function updateOtpDigit(index: number, value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 6);
    if (digits.length > 1) {
      const nextDigits = Array.from({ length: 6 }, (_, digitIndex) =>
        digits[digitIndex] ?? "",
      );
      setOtpDigits(nextDigits);
      otpInputRefs.current[Math.min(digits.length, 5)]?.focus();
      return;
    }

    const nextDigits = [...otpDigits];
    nextDigits[index] = digits;
    setOtpDigits(nextDigits);
    if (digits && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpPaste(event: React.ClipboardEvent<HTMLInputElement>) {
    const digits = event.clipboardData.getData("text").replace(/\D/g, "");
    if (!digits) {
      return;
    }

    event.preventDefault();
    const nextDigits = Array.from({ length: 6 }, (_, index) =>
      digits[index] ?? "",
    );
    setOtpDigits(nextDigits);
    otpInputRefs.current[Math.min(digits.length, 5)]?.focus();
  }

  function handleOtpKeyDown(
    index: number,
    event: React.KeyboardEvent<HTMLInputElement>,
  ) {
    if (event.key === "Backspace" && !otpDigits[index] && index > 0) {
      const nextDigits = [...otpDigits];
      nextDigits[index - 1] = "";
      setOtpDigits(nextDigits);
      otpInputRefs.current[index - 1]?.focus();
    }
  }

  function renderOtpInputs(label: string) {
    return (
      <fieldset className="auth-otp-fieldset">
        <legend>{label}</legend>
        <div
          aria-label={`Six-digit ${label.toLowerCase()}`}
          className="auth-otp-inputs"
          role="group"
        >
          {otpDigits.map((digit, index) => (
            <input
              aria-label={`Digit ${index + 1} of 6`}
              autoComplete={index === 0 ? "one-time-code" : "off"}
              className="auth-otp-digit"
              inputMode="numeric"
              key={index}
              maxLength={index === 0 ? 6 : 1}
              onChange={(event) =>
                updateOtpDigit(index, event.currentTarget.value)
              }
              onKeyDown={(event) => handleOtpKeyDown(index, event)}
              onPaste={handleOtpPaste}
              ref={(element) => {
                otpInputRefs.current[index] = element;
              }}
              type="text"
              value={digit}
            />
          ))}
        </div>
      </fieldset>
    );
  }

  async function sendVerifiedWelcomeEmail() {
    try {
      const response = await fetch("/api/v1/me/welcome", { method: "POST" });
      if (!response.ok) {
        throw new Error(`Welcome email request failed with status ${response.status}.`);
      }
    } catch (error) {
      console.error("Could not request the verified-account welcome email.", error);
    }
  }

  function navigateAfterAuthentication() {
    router.replace(getAuthenticatedDestination(returnTo));
    router.refresh();
  }

  async function handleGoogleSignIn() {
    setErrorMessage(null);
    setNotice(null);
    setGooglePending(true);

    try {
      const callbackURL = new URL(
        getAuthenticatedDestination(returnTo),
        window.location.origin,
      ).toString();
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL,
      });

      if (result.error) {
        setErrorMessage(
          result.error.message ?? "We could not continue with Google.",
        );
        setGooglePending(false);
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "We could not continue with Google.",
      );
      setGooglePending(false);
    }
  }

  function handleCredentialsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setNotice(null);

    const formData = new FormData(event.currentTarget);
    const nextEmail = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const nextFieldErrors: AuthFieldErrors = {
      ...(isSignUp ? { name: getFieldError("name", name) } : {}),
      email: getFieldError("email", nextEmail),
      password: getFieldError("password", password),
    };

    setFieldErrors(nextFieldErrors);
    if (Object.values(nextFieldErrors).some(Boolean)) {
      return;
    }

    onEmailChange(nextEmail);
    startTransition(async () => {
      try {
        if (isSignUp) {
          const result = await authClient.signUp.email({
            name,
            email: nextEmail,
            password,
          });
          if (result.error) {
            setErrorMessage(
              result.error.message ?? "We could not create your account.",
            );
            return;
          }

          setSignupPassword(password);
          setAuxiliaryStep("verify-sign-up");
          if (result.data?.token) {
            const signOutResult = await authClient.signOut();
            if (signOutResult.error) {
              setErrorMessage(
                "Your account was created, but we could not complete sign-out. Verify your email before continuing.",
              );
              return;
            }

            const otpResult = await authClient.emailOtp.sendVerificationOtp({
              email: nextEmail,
              type: "email-verification",
            });
            if (otpResult.error) {
              setErrorMessage(
                "Your account was created, but we could not send a verification code. Try sending a new code.",
              );
              return;
            }
          }
          setNotice(`A verification code has been sent to ${nextEmail}.`);
          return;
        }

        const result = await authClient.signIn.email({
          email: nextEmail,
          password,
        });
        if (result.error) {
          setErrorMessage(
            result.error.message ?? "Authentication failed. Please try again.",
          );
          return;
        }

        navigateAfterAuthentication();
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "We could not complete your request. Please try again.",
        );
      }
    });
  }

  function handleVerificationSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    const otp = otpDigits.join("");
    if (!/^\d{6}$/.test(otp)) {
      setErrorMessage("Enter the six-digit code from your email.");
      return;
    }

    startTransition(async () => {
      try {
        const verification = await authClient.emailOtp.verifyEmail({
          email,
          otp,
        });
        if (verification.error) {
          setErrorMessage(
            verification.error.message ?? "That code could not be verified.",
          );
          return;
        }

        const session = await authClient.getSession();
        if (session.data?.user?.emailVerified) {
          await sendVerifiedWelcomeEmail();
          navigateAfterAuthentication();
          return;
        }

        const signIn = await authClient.signIn.email({
          email,
          password: signupPassword,
        });
        if (signIn.error) {
          setAuxiliaryStep("credentials");
          setNotice("Your email is verified. Sign in to continue.");
          return;
        }

        await sendVerifiedWelcomeEmail();
        navigateAfterAuthentication();
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "We could not verify your email. Please try again.",
        );
      }
    });
  }

  function handleResendVerification() {
    setErrorMessage(null);
    startTransition(async () => {
      try {
        const result =
          step === "reset-password"
            ? await authClient.forgetPassword.emailOtp({ email })
            : await authClient.emailOtp.sendVerificationOtp({
                email,
                type: "email-verification",
              });
        if (result.error) {
          setErrorMessage(
            result.error.message ?? "We could not send another code.",
          );
          return;
        }
        setNotice(
          step === "reset-password"
            ? "A new password reset code has been sent."
            : "A new verification code has been sent.",
        );
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "We could not send another code.",
        );
      }
    });
  }

  function handlePasswordResetRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    const formData = new FormData(event.currentTarget);
    const nextEmail = String(formData.get("email") ?? "").trim();
    const emailError = getFieldError("email", nextEmail);
    setFieldError("email", nextEmail);
    if (emailError) {
      return;
    }

    onEmailChange(nextEmail);
    startTransition(async () => {
      try {
        const result = await authClient.forgetPassword.emailOtp({
          email: nextEmail,
        });
        if (result.error) {
          setErrorMessage(
            result.error.message ?? "We could not send a password reset code.",
          );
          return;
        }
        setAuxiliaryStep("reset-password");
        setNotice("If an account exists for this address, a reset code has been sent.");
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "We could not send a password reset code.",
        );
      }
    });
  }

  function handlePasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    const formData = new FormData(event.currentTarget);
    const otp = otpDigits.join("");
    const password = String(formData.get("password") ?? "");
    const passwordError = getFieldError("password", password);
    if (!/^\d{6}$/.test(otp)) {
      setErrorMessage("Enter the six-digit code from your email.");
      return;
    }
    if (passwordError) {
      setFieldError("password", password);
      setErrorMessage(passwordError);
      return;
    }

    startTransition(async () => {
      try {
        const result = await authClient.emailOtp.resetPassword({
          email,
          otp,
          password,
        });
        if (result.error) {
          setErrorMessage(
            result.error.message ?? "We could not reset your password.",
          );
          return;
        }
        setAuxiliaryStep("credentials");
        setNotice("Your password has been reset. Sign in with your new password.");
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "We could not reset your password.",
        );
      }
    });
  }

  function renderFeedback() {
    return (
      <>
        {errorMessage && (
          <p className="auth-error" role="alert">
            {errorMessage}
          </p>
        )}
        {notice && (
          <p className="auth-notice" role="status">
            {notice}
          </p>
        )}
      </>
    );
  }

  if (step === "verify-sign-up") {
    return (
      <form
        autoComplete="off"
        className="auth-form"
        noValidate
        onSubmit={handleVerificationSubmit}
      >
        <p className="auth-flow-copy">
          Enter the six-digit code we sent to <strong>{email}</strong>.
        </p>
        {renderOtpInputs("Verification code")}
        {renderFeedback()}
        <button
          className="button-primary auth-submit"
          disabled={pending || googlePending}
        >
          {pending ? <ButtonSpinner label="Verifying email" /> : "Verify email"}
        </button>
        <button
          className="auth-text-button"
          disabled={pending}
          onClick={handleResendVerification}
          type="button"
        >
          Send a new code
        </button>
      </form>
    );
  }

  if (step === "request-password-reset") {
    return (
      <form
        className="auth-form"
        noValidate
        onSubmit={handlePasswordResetRequest}
      >
        <p className="auth-flow-copy">
          Enter your email address and we’ll send a password reset code.
        </p>
        <label>
          <span>Email address</span>
          <input
            aria-describedby={fieldErrors.email ? "auth-email-error" : undefined}
            aria-invalid={Boolean(fieldErrors.email)}
            autoComplete="email"
            maxLength={254}
            name="email"
            onBlur={(event) => setFieldError("email", event.currentTarget.value)}
            onChange={(event) => {
              onEmailChange(event.currentTarget.value);
              updateFieldError("email", event.currentTarget.value);
            }}
            required
            type="email"
            value={email}
          />
          {fieldErrors.email && (
            <span className="auth-field-error" id="auth-email-error" role="alert">
              {fieldErrors.email}
            </span>
          )}
        </label>
        {renderFeedback()}
        <button className="button-primary auth-submit" disabled={pending}>
          {pending ? <ButtonSpinner label="Sending code" /> : "Send reset code"}
        </button>
        <button
          className="auth-text-button"
          onClick={() => setAuxiliaryStep("credentials")}
          type="button"
        >
          Back to sign in
        </button>
      </form>
    );
  }

  if (step === "reset-password") {
    return (
      <form
        autoComplete="off"
        className="auth-form"
        noValidate
        onSubmit={handlePasswordReset}
      >
        <p className="auth-flow-copy">
          Enter the reset code sent to <strong>{email}</strong> and choose a new
          password.
        </p>
        {renderOtpInputs("Reset code")}
        <label>
          <span>New password</span>
          <input
            autoComplete="new-password"
            minLength={8}
            name="password"
            required
            type="password"
          />
        </label>
        {renderFeedback()}
        <button className="button-primary auth-submit" disabled={pending}>
          {pending ? <ButtonSpinner label="Resetting password" /> : "Reset password"}
        </button>
        <button
          className="auth-text-button"
          disabled={pending}
          onClick={handleResendVerification}
          type="button"
        >
          Send a new code
        </button>
      </form>
    );
  }

  return (
    <form className="auth-form" noValidate onSubmit={handleCredentialsSubmit}>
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
            onBlur={(event) => setFieldError("name", event.currentTarget.value)}
            onChange={(event) => updateFieldError("name", event.currentTarget.value)}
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
          aria-describedby={fieldErrors.email ? "auth-email-error" : undefined}
          aria-invalid={Boolean(fieldErrors.email)}
          autoComplete="email"
          maxLength={254}
          name="email"
          onBlur={(event) => setFieldError("email", event.currentTarget.value)}
          onChange={(event) => {
            onEmailChange(event.currentTarget.value);
            updateFieldError("email", event.currentTarget.value);
          }}
          required
          type="email"
          value={email}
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
      {!isSignUp && (
        <button
          className="auth-text-button auth-forgot-password"
          onClick={() => setAuxiliaryStep("request-password-reset")}
          type="button"
        >
          Forgot password?
        </button>
      )}
      {renderFeedback()}
      <button className="button-primary auth-submit" disabled={pending}>
        {pending ? (
          <ButtonSpinner label={isSignUp ? "Creating account" : "Signing in"} />
        ) : isSignUp ? (
          "Create account"
        ) : (
          "Sign in"
        )}
      </button>
      <div aria-hidden="true" className="auth-divider">
        <span>or</span>
      </div>
      <button
        className="auth-google-button"
        disabled={pending || googlePending}
        onClick={handleGoogleSignIn}
        type="button"
      >
        {googlePending ? (
          <ButtonSpinner label="Connecting to Google" />
        ) : (
          <>
            <span aria-hidden="true" className="auth-google-icon">
              <svg
                aria-hidden="true"
                focusable="false"
                viewBox="0 0 24 24"
              >
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.27c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.99 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.63 6.16-4.63z"
                />
              </svg>
            </span>
            Continue with Google
          </>
        )}
      </button>
    </form>
  );
}
