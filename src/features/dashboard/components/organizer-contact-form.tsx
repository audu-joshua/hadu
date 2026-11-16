"use client";

import { useState, type FormEvent } from "react";
import { ButtonSpinner } from "@/components/button-spinner";

type OrganizerContactFormProps = {
  organizerId: string;
  organizerName: string;
  initialPhone: string | null;
};

export function OrganizerContactForm({
  organizerId,
  organizerName,
  initialPhone,
}: OrganizerContactFormProps) {
  const [phone, setPhone] = useState(initialPhone ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function savePhone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }

    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(
        `/api/v1/organizers/${encodeURIComponent(organizerId)}/profile`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ contactPhone: phone }),
        },
      );
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(getApiErrorMessage(result));
      }

      setNotice("Phone number saved. New event forms can now prefill it.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "We could not save this phone number. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="organizer-contact-form" onSubmit={savePhone}>
      <label className="dashboard-profile-field">
        <span>{organizerName} phone number</span>
        <input
          autoComplete="tel"
          maxLength={30}
          onChange={(event) => {
            setPhone(event.currentTarget.value);
            setNotice(null);
          }}
          placeholder="+234 800 000 0000"
          type="tel"
          value={phone}
        />
      </label>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="dashboard-profile-notice" role="status">
          {notice}
        </p>
      )}
      <button className="dashboard-event-action" disabled={pending} type="submit">
        {pending ? (
          <ButtonSpinner label="Saving organizer phone number" />
        ) : (
          "Save phone number"
        )}
      </button>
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

  return "We could not save this phone number. Please try again.";
}
