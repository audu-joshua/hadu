"use client";

import { useState, useSyncExternalStore } from "react";

type ShareButtonProps = {
  title: string;
  text: string;
  path: string;
  iconOnly?: boolean;
  showWhatsApp?: boolean;
};

const subscribeToLocation = () => () => {};
const getClientOrigin = () => window.location.origin;
const getServerOrigin = () =>
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export function ShareButton({
  title,
  text,
  path,
  iconOnly = false,
  showWhatsApp = true,
}: ShareButtonProps) {
  const [status, setStatus] = useState("");
  const siteOrigin = useSyncExternalStore(
    subscribeToLocation,
    getClientOrigin,
    getServerOrigin,
  );
  const eventUrl = new URL(path, siteOrigin).toString();
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`${text} ${eventUrl}`)}`;

  async function shareEvent() {
    const url = new URL(path, window.location.origin).toString();

    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        setStatus("Event shared.");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setStatus("Event link copied.");
    } catch {
      setStatus("Sharing is unavailable in this browser.");
    }
  }

  return (
    <div>
      <div className={`share-actions${iconOnly ? " is-icon-only" : ""}`}>
        <button
          aria-label={iconOnly ? `Share ${title}` : undefined}
          className="share-button"
          type="button"
          onClick={shareEvent}
        >
          <ShareIcon />
          {!iconOnly && "Share"}
        </button>
        {showWhatsApp && (
          <a
            aria-label={iconOnly ? `Share ${title} on WhatsApp` : undefined}
            className="share-whatsapp"
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
          >
            <WhatsAppIcon />
            {!iconOnly && "WhatsApp"}
            {!iconOnly && (
              <span aria-hidden="true" className="share-whatsapp-arrow">
                <ShareArrowIcon />
              </span>
            )}
          </a>
        )}
      </div>
      <p
        className={`share-status${iconOnly ? " visually-hidden" : ""}`}
        aria-live="polite"
      >
        {status}
      </p>
    </div>
  );
}

function ShareArrowIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 8h9M8 3l5 5-5 5" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <circle cx="18" cy="5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="19" r="2.5" />
      <path d="m8.2 10.8 7.6-4.5m-7.6 7 7.6 4.5" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    >
      <path d="M20 11.7a8 8 0 0 1-11.8 7L4 20l1.3-4A8 8 0 1 1 20 11.7Z" />
      <path d="M9 8.5c.3-.6.7-.5 1-.1l.8 1.2c.2.3.1.6-.2.9l-.5.5c.5 1 1.3 1.8 2.4 2.3l.5-.6c.2-.3.5-.4.8-.2l1.3.6c.4.2.5.6.2 1-.4.6-1.1 1-1.8 1-2.1-.1-5.3-2.8-5.5-5-.1-.6.3-1.2 1-1.6Z" />
    </svg>
  );
}
