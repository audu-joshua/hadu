"use client";

import { getNigerianNationalNumber, normalizeNigerianPhoneNumber } from "@/features/events/contact-validation";

type NigerianPhoneInputProps = {
  id: string;
  name?: string;
  value: string;
  onChange: (nationalNumber: string) => void;
  required?: boolean;
  autoComplete?: string;
  disabled?: boolean;
};

export function NigerianPhoneInput({
  id,
  name,
  value,
  onChange,
  required = false,
  autoComplete = "tel-national",
  disabled = false,
}: NigerianPhoneInputProps) {
  const normalizedPhone = normalizeNigerianPhoneNumber(value) ?? "";

  return (
    <div className="nigerian-phone-input">
      <span aria-label="Nigeria calling code" className="nigerian-phone-prefix">
        <svg aria-hidden="true" viewBox="0 0 18 12">
          <rect fill="#008751" height="12" rx="1" width="18" />
          <path d="M6 0h6v12H6z" fill="#fff" />
        </svg>
        <span>+234</span>
      </span>
      <input
        autoComplete={autoComplete}
        disabled={disabled}
        id={id}
        inputMode="numeric"
        maxLength={20}
        onChange={(event) =>
          onChange(getNigerianNationalNumber(event.currentTarget.value))
        }
        pattern="[1-9][0-9]{9}"
        placeholder="801 234 5678"
        required={required}
        type="tel"
        value={getNigerianNationalNumber(value)}
      />
      {name && (
        <input name={name} type="hidden" value={normalizedPhone} />
      )}
    </div>
  );
}
