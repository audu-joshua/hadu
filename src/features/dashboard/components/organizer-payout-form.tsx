"use client";

import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { ButtonSpinner } from "@/components/button-spinner";

type OrganizerPayoutFormProps = {
  organizerId: string;
  organizerName: string;
  hasPaystackSubaccount: boolean;
  initialAccountLastFour: string | null;
  initialAccountName: string | null;
  initialBankCode: string | null;
  initialBankName: string | null;
};

type BankOption = {
  code: string;
  name: string;
};

export function OrganizerPayoutForm({
  organizerId,
  organizerName,
  hasPaystackSubaccount,
  initialAccountLastFour,
  initialAccountName,
  initialBankCode,
  initialBankName,
}: OrganizerPayoutFormProps) {
  const router = useRouter();
  const [banks, setBanks] = useState<BankOption[]>([]);
  const [bankLoading, setBankLoading] = useState(true);
  const [bankLoadError, setBankLoadError] = useState<string | null>(null);
  const [bankCode, setBankCode] = useState(initialBankCode ?? "");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState<string | null>(null);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [codeDigits, setCodeDigits] = useState<string[]>(() =>
    Array.from({ length: 6 }, () => ""),
  );
  const codeRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [step, setStep] = useState<"account" | "verify">("account");
  const [isEditing, setIsEditing] = useState(
    !initialBankName || !initialAccountLastFour,
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savedAccount, setSavedAccount] = useState({
    accountLastFour: initialAccountLastFour,
    accountName: initialAccountName,
    bankName: initialBankName,
    hasSubaccount: hasPaystackSubaccount,
  });
  const hasSavedAccountDetails = Boolean(
    savedAccount.bankName && savedAccount.accountLastFour,
  );

  useEffect(() => {
    if (!isEditing) return;

    const controller = new AbortController();
    async function loadBanks() {
      setBankLoading(true);
      setBankLoadError(null);
      try {
        const response = await fetch("/api/v1/payments/banks", {
          signal: controller.signal,
        });
        const result: unknown = await response.json();
        if (!response.ok || !isBankListResponse(result)) {
          throw new Error(getApiErrorMessage(result));
        }
        setBanks(result.data);
      } catch (caught) {
        if (caught instanceof DOMException && caught.name === "AbortError") {
          return;
        }
        setBankLoadError(
          caught instanceof Error
            ? caught.message
            : "We could not load Nigerian banks. Please try again.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setBankLoading(false);
        }
      }
    }

    void loadBanks();
    return () => controller.abort();
  }, [isEditing]);

  async function sendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(
        `/api/v1/organizers/${encodeURIComponent(organizerId)}/payout/otp`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ bankCode, accountNumber }),
        },
      );
      const result: unknown = await response.json();
      if (!response.ok || !isPayoutChallengeResponse(result)) {
        throw new Error(getApiErrorMessage(result));
      }
      setAccountName(result.data.accountName);
      setChallengeId(result.data.challengeId);
      setCodeDigits(Array.from({ length: 6 }, () => ""));
      setStep("verify");
      setNotice("A verification code has been sent to your verified account email.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "We could not send a verification code. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  async function savePayoutAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !challengeId) return;
    const code = codeDigits.join("");
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the six-digit verification code.");
      return;
    }

    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(
        `/api/v1/organizers/${encodeURIComponent(organizerId)}/payout`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            challengeId,
            code,
            bankCode,
            accountNumber,
          }),
        },
      );
      const result: unknown = await response.json();
      if (!response.ok || !isPayoutSavedResponse(result)) {
        throw new Error(getApiErrorMessage(result));
      }

      setSavedAccount({
        accountLastFour: result.data.accountLastFour,
        accountName: result.data.accountName,
        bankName: result.data.bankName,
        hasSubaccount: true,
      });
      setStep("account");
      setAccountNumber("");
      setChallengeId(null);
      setCodeDigits(Array.from({ length: 6 }, () => ""));
      setAccountName(null);
      setIsEditing(false);
      setNotice("Payout account verified and saved. Future split payments will use this account.");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "We could not update this payout account. Request a new code and try again.",
      );
    } finally {
      setPending(false);
    }
  }

  function updateCodeDigit(index: number, value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 6);
    if (digits.length > 1) {
      setCodeDigits(Array.from({ length: 6 }, (_, digitIndex) => digits[digitIndex] ?? ""));
      codeRefs.current[Math.min(digits.length, 5)]?.focus();
      return;
    }
    setCodeDigits((current) =>
      current.map((digit, digitIndex) => digitIndex === index ? digits : digit),
    );
    if (digits && index < 5) codeRefs.current[index + 1]?.focus();
  }

  function pasteCode(event: ClipboardEvent<HTMLInputElement>) {
    const digits = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!digits) return;
    event.preventDefault();
    setCodeDigits(Array.from({ length: 6 }, (_, index) => digits[index] ?? ""));
    codeRefs.current[Math.min(digits.length, 5)]?.focus();
  }

  function handleCodeKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !codeDigits[index] && index > 0) {
      setCodeDigits((current) =>
        current.map((digit, digitIndex) => digitIndex === index - 1 ? "" : digit),
      );
      codeRefs.current[index - 1]?.focus();
    }
  }

  return (
    <section className="organizer-payout-settings">
      <div className="organizer-payout-heading">
        <div>
          <strong>{organizerName} payout account</strong>
          <span>
            Choose a Nigerian bank. We’ll confirm the account name and email a
            code before saving changes.
          </span>
        </div>
        <span className={`organizer-payout-status${savedAccount.hasSubaccount ? " is-ready" : ""}`}>
          {savedAccount.hasSubaccount ? "Ready for split payments" : "Setup required"}
        </span>
      </div>

      {hasSavedAccountDetails && !savedAccount.hasSubaccount && !isEditing && (
        <p className="dashboard-profile-notice" role="status">
          Re-verify this payout account in the current Paystack environment to
          enable paid ticket checkout.
        </p>
      )}

      {hasSavedAccountDetails && (
        <div className="organizer-payout-saved-actions">
          <p className="organizer-payout-saved">
            <span>Current account</span>
            <strong>{savedAccount.accountName ?? "Verified account"}</strong>
            <span>
              {savedAccount.bankName} · •••• {savedAccount.accountLastFour}
            </span>
          </p>
          {!isEditing && (
            <button
              className="dashboard-event-action"
              onClick={() => {
                setIsEditing(true);
                setError(null);
                setNotice(null);
              }}
              type="button"
            >
              {savedAccount.hasSubaccount
                ? "Change payout account"
                : "Verify payout account"}
            </button>
          )}
        </div>
      )}

      {isEditing && step === "account" ? (
        <form autoComplete="off" className="organizer-payout-form" onSubmit={sendCode}>
          <label>
            <span>Bank</span>
            <span className="organizer-bank-select">
              <select
                disabled={bankLoading || Boolean(bankLoadError)}
                onChange={(event) => setBankCode(event.currentTarget.value)}
                required
                value={bankCode}
              >
                <option value="">
                  {bankLoading ? "Loading banks…" : "Select your bank"}
                </option>
                {banks.map((bank) => (
                  <option key={bank.code} value={bank.code}>
                    {bank.name}
                  </option>
                ))}
              </select>
              <svg aria-hidden="true" viewBox="0 0 16 16" fill="none">
                <path d="m3 6 5 5 5-5" />
              </svg>
            </span>
          </label>
          <label>
            <span>Account number</span>
            <input
              autoComplete="off"
              inputMode="numeric"
              maxLength={10}
              onChange={(event) =>
                setAccountNumber(event.currentTarget.value.replace(/\D/g, "").slice(0, 10))
              }
              placeholder="10-digit account number"
              required
              value={accountNumber}
            />
          </label>
          {bankLoadError && (
            <p className="auth-error" role="alert">
              {bankLoadError}
            </p>
          )}
          {error && <p className="auth-error" role="alert">{error}</p>}
          {notice && <p className="dashboard-profile-notice" role="status">{notice}</p>}
          <div className="organizer-payout-actions">
            {hasSavedAccountDetails && (
              <button
                className="dashboard-event-action"
                disabled={pending}
                onClick={() => {
                  setBankCode(initialBankCode ?? "");
                  setAccountNumber("");
                  setChallengeId(null);
                  setCodeDigits(Array.from({ length: 6 }, () => ""));
                  setAccountName(null);
                  setIsEditing(false);
                  setError(null);
                  setNotice(null);
                }}
                type="button"
              >
                Keep current account
              </button>
            )}
            <button
              className="dashboard-event-action organizer-payout-submit"
              disabled={pending || bankLoading || banks.length === 0}
              type="submit"
            >
              {pending ? <ButtonSpinner label="Verifying bank account" /> : "Verify account & send code"}
            </button>
          </div>
        </form>
      ) : isEditing ? (
        <form autoComplete="off" className="organizer-payout-form" onSubmit={savePayoutAccount}>
          <p className="organizer-payout-confirmation">
            Paystack found <strong>{accountName}</strong> at{" "}
            <strong>{banks.find((bank) => bank.code === bankCode)?.name}</strong>,
            account ending in <strong>{accountNumber.slice(-4)}</strong>.
          </p>
          <fieldset className="organizer-payout-otp">
            <legend>Six-digit email code</legend>
            <div className="organizer-payout-otp-inputs">
              {codeDigits.map((digit, index) => (
                <input
                  aria-label={`Digit ${index + 1} of 6`}
                  autoComplete={index === 0 ? "one-time-code" : "off"}
                  inputMode="numeric"
                  key={index}
                  maxLength={index === 0 ? 6 : 1}
                  onChange={(event) => updateCodeDigit(index, event.currentTarget.value)}
                  onKeyDown={(event) => handleCodeKeyDown(index, event)}
                  onPaste={pasteCode}
                  ref={(element) => { codeRefs.current[index] = element; }}
                  value={digit}
                />
              ))}
            </div>
          </fieldset>
          {error && <p className="auth-error" role="alert">{error}</p>}
          {notice && <p className="dashboard-profile-notice" role="status">{notice}</p>}
          <div className="organizer-payout-actions">
            <button
              className="dashboard-event-action"
              disabled={pending}
              onClick={() => {
                setStep("account");
                setError(null);
                setNotice(null);
              }}
              type="button"
            >
              Change account
            </button>
            <button
              className="dashboard-event-action organizer-payout-submit"
              disabled={pending || !challengeId}
              type="submit"
            >
              {pending ? <ButtonSpinner label="Saving payout account" /> : "Confirm & save"}
            </button>
          </div>
        </form>
      ) : null}
      {!isEditing && notice && (
        <p className="dashboard-profile-notice" role="status">
          {notice}
        </p>
      )}
      {!isEditing && error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function isBankListResponse(
  value: unknown,
): value is { data: BankOption[] } {
  return (
    typeof value === "object" &&
    value !== null &&
    "data" in value &&
    Array.isArray(value.data) &&
    value.data.every(
      (bank) =>
        typeof bank === "object" &&
        bank !== null &&
        "code" in bank &&
        typeof bank.code === "string" &&
        "name" in bank &&
        typeof bank.name === "string",
    )
  );
}

function isPayoutChallengeResponse(
  value: unknown,
): value is { data: { challengeId: string; accountName: string } } {
  return (
    typeof value === "object" &&
    value !== null &&
    "data" in value &&
    typeof value.data === "object" &&
    value.data !== null &&
    "challengeId" in value.data &&
    typeof value.data.challengeId === "string" &&
    "accountName" in value.data &&
    typeof value.data.accountName === "string"
  );
}

function isPayoutSavedResponse(
  value: unknown,
): value is {
  data: {
    accountLastFour: string;
    accountName: string;
    bankName: string;
  };
} {
  return (
    typeof value === "object" &&
    value !== null &&
    "data" in value &&
    typeof value.data === "object" &&
    value.data !== null &&
    "accountLastFour" in value.data &&
    typeof value.data.accountLastFour === "string" &&
    "accountName" in value.data &&
    typeof value.data.accountName === "string" &&
    "bankName" in value.data &&
    typeof value.data.bankName === "string"
  );
}

function getApiErrorMessage(value: unknown) {
  if (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof value.error === "object" &&
    value.error !== null &&
    "message" in value.error &&
    typeof value.error.message === "string"
  ) {
    return value.error.message;
  }

  return "We could not update your payout account. Please try again.";
}
