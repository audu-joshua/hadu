"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ButtonSpinner } from "@/components/button-spinner";

type PayoutSubaccountFormProps = {
  organizerId: string;
  organizerName: string;
  subaccountCode: string | null;
};

export function PayoutSubaccountForm({
  organizerId,
  organizerName,
  subaccountCode,
}: PayoutSubaccountFormProps) {
  const router = useRouter();
  const [code, setCode] = useState(subaccountCode ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function saveSubaccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch(
        `/api/v1/admin/organizers/${encodeURIComponent(organizerId)}/payout`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ subaccountCode: code.trim() || null }),
        },
      );
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(getApiErrorMessage(result));
      }

      setMessage(
        code.trim()
          ? "Paystack subaccount code saved."
          : "Paystack subaccount code removed.",
      );
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The Paystack subaccount code could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="admin-payout-form" onSubmit={saveSubaccount}>
      <label htmlFor={`payout-code-${organizerId}`}>
        Paystack subaccount code
      </label>
      <div className="admin-payout-input-row">
        <input
          autoComplete="off"
          id={`payout-code-${organizerId}`}
          maxLength={80}
          onChange={(event) => setCode(event.target.value)}
          placeholder="ACCT_..."
          spellCheck={false}
          value={code}
        />
        <button className="button-secondary" disabled={saving} type="submit">
          {saving ? (
            <ButtonSpinner label="Saving payout account" />
          ) : code.trim() ? (
            "Save code"
          ) : (
            "Remove code"
          )}
        </button>
      </div>
      <p className="admin-payout-help">
        Create and verify this subaccount in Paystack first. Hadu stores only
        its code; never enter a secret key here. Paid checkout is unavailable
        until an organizer has a code.
      </p>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="admin-payout-success" role="status">
          {organizerName}: {message}
        </p>
      )}
    </form>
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

  return "The Paystack subaccount code could not be saved.";
}
