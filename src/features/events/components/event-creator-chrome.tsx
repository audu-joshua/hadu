import Link from "next/link";
import { HaduWordmark } from "@/components/hadu-wordmark";

type EventCreatorChromeProps = {
  step: 1 | 2 | 3 | 4;
  backHref?: string;
  backLabel?: string;
  closeHref?: string;
  closeLabel?: string;
  onClose?: () => void;
  onBack?: () => void;
};

const steps = [
  "Basics",
  "Date & venue",
  "Tickets",
  "Preview",
] as const;

export function EventCreatorChrome({
  step,
  backHref,
  backLabel,
  closeHref,
  closeLabel = "Close event creator",
  onClose,
  onBack,
}: EventCreatorChromeProps) {
  const isCloseLayout = Boolean(closeHref || onClose);

  return (
    <>
      <header
        className={`event-creator-topbar${isCloseLayout ? " is-close-layout" : ""}`}
      >
        {isCloseLayout ? (
          <>
            <Link aria-label="hadu home" className="event-creator-brand" href="/">
              <HaduWordmark />
            </Link>
            <span className="event-creator-counter">Step {step} of 4</span>
            {closeHref ? (
              <Link
                aria-label={closeLabel}
                className="event-creator-close"
                href={closeHref}
              >
                <CloseIcon />
              </Link>
            ) : (
              <button
                aria-label={closeLabel}
                className="event-creator-close"
                onClick={onClose}
                type="button"
              >
                <CloseIcon />
              </button>
            )}
          </>
        ) : (
          <>
            {backHref ? (
              <Link
                aria-label={backLabel}
                className="event-creator-back"
                href={backHref}
              >
                <ChevronLeft />
              </Link>
            ) : (
              <button
                aria-label={backLabel}
                className="event-creator-back"
                onClick={onBack}
                type="button"
              >
                <ChevronLeft />
              </button>
            )}
            <Link aria-label="hadu home" className="event-creator-brand" href="/">
              <HaduWordmark />
            </Link>
            <span className="event-creator-counter">Step {step} of 4</span>
          </>
        )}
      </header>
      <div
        aria-label={`Event creation progress: step ${step} of 4`}
        aria-valuemax={4}
        aria-valuemin={1}
        aria-valuenow={step}
        className="event-creator-progress"
        role="progressbar"
      >
        <span style={{ width: `${(step / 4) * 100}%` }} />
      </div>
      <ol className="event-creator-steps" aria-label="Creation steps">
        {steps.map((label, index) => {
          const currentStep = index + 1;
          return (
            <li
              className={
                currentStep === step
                  ? "is-current"
                  : currentStep < step
                    ? "is-complete"
                    : ""
              }
              key={label}
            >
              <span>{String(currentStep).padStart(2, "0")}</span>
              {label}
            </li>
          );
        })}
      </ol>
    </>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="m3.5 3.5 9 9m0-9-9 9" />
    </svg>
  );
}

function ChevronLeft() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="m10 3-5 5 5 5" />
    </svg>
  );
}
