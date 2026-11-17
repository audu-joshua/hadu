"use client";

import { useState, useSyncExternalStore } from "react";

type ShareButtonProps = {
  title: string;
  text: string;
  path: string;
};

const subscribeToLocation = () => () => {};
const getClientOrigin = () => window.location.origin;
const getServerOrigin = () =>
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export function ShareButton({ title, text, path }: ShareButtonProps) {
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
      <div className="share-actions">
        <button className="share-button" type="button" onClick={shareEvent}>
          <ShareIcon />
          Share event
        </button>
        <a
          className="share-whatsapp"
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
        >
          WhatsApp
          <span aria-hidden="true" className="share-whatsapp-arrow">
            <ShareArrowIcon />
          </span>
        </a>
      </div>
      <p className="share-status" aria-live="polite">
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
