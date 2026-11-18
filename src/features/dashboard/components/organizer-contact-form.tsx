"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ButtonSpinner } from "@/components/button-spinner";
import { normalizeNigerianPhoneNumber } from "@/features/events/contact-validation";
import { NigerianPhoneInput } from "@/features/events/components/nigerian-phone-input";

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
  const router = useRouter();
  const [phone, setPhone] = useState(initialPhone ?? "");
  const [savedPhone, setSavedPhone] = useState(initialPhone ?? "");
  const [isEditing, setIsEditing] = useState(!initialPhone?.trim());
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function savePhone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }

    const normalizedPhone = normalizeNigerianPhoneNumber(phone);
    if (!normalizedPhone) {
      setError("Enter a valid 10-digit Nigerian phone number.");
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
          body: JSON.stringify({ contactPhone: normalizedPhone }),
        },
      );
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(getApiErrorMessage(result));
      }

      setPhone(normalizedPhone);
      setSavedPhone(normalizedPhone);
      setIsEditing(false);
      setNotice("Phone number saved. New event forms can now prefill it.");
      router.refresh();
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
    <section className="organizer-contact-form">
      <div className="organizer-contact-heading">
        <div>
          <strong>{organizerName} contact</strong>
          <span>Used to prefill your event contact details.</span>
        </div>
      </div>
      {savedPhone.trim() && !isEditing ? (
        <div className="organizer-contact-saved">
          <p>
            <span>Phone number</span>
            <strong>{savedPhone}</strong>
          </p>
          <button
            className="dashboard-event-action"
            onClick={() => {
              setIsEditing(true);
              setError(null);
              setNotice(null);
            }}
            type="button"
          >
            Change number
          </button>
        </div>
      ) : (
        <form className="organizer-contact-edit-form" onSubmit={savePhone}>
          <label className="dashboard-profile-field">
            <span>{organizerName} phone number</span>
            <NigerianPhoneInput
              id={`organizer-phone-${organizerId}`}
              onChange={(nationalNumber) => {
                setPhone(nationalNumber);
                setNotice(null);
              }}
              required
              value={phone}
            />
          </label>
          <div className="organizer-contact-actions">
            <button
              className="dashboard-event-action"
              disabled={pending}
              type="submit"
            >
              {pending ? (
                <ButtonSpinner label="Saving organizer phone number" />
              ) : (
                "Save phone number"
              )}
            </button>
            {savedPhone.trim() && (
              <button
                className="dashboard-event-action"
                disabled={pending}
                onClick={() => {
                  setPhone(savedPhone);
                  setIsEditing(false);
                  setError(null);
                  setNotice(null);
                }}
                type="button"
              >
                Keep current number
              </button>
            )}
          </div>
        </form>
      )}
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
    </section>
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
