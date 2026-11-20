"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./event-ticket-sheet.module.css";

const CLOSE_ANIMATION_MS = 300;

type EventTicketSheetProps = {
  children: ReactNode;
  eventTitle: string;
  priceLabel: string;
  desktopTickets?: { name: string; priceLabel: string }[];
  isDemo?: boolean;
};

export function EventTicketSheet({
  children,
  eventTitle,
  priceLabel,
  desktopTickets,
  isDemo = false,
}: EventTicketSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    const frame = window.requestAnimationFrame(() => setIsVisible(true));

    return () => {
      window.cancelAnimationFrame(frame);
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      document.body.style.overflow = previousOverflow;
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [isOpen]);

  function openSheet() {
    setIsClosing(false);
    setIsOpen(true);
  }

  function closeSheet() {
    if (isClosing) {
      return;
    }

    setIsClosing(true);
    setIsVisible(false);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setIsOpen(false);
      setIsClosing(false);
    }, CLOSE_ANIMATION_MS);
  }

  return (
    <>
      <div className="event-ticket-dock">
        <div className="event-ticket-dock-price">
          <span>Tickets for {eventTitle}</span>
          <strong>{priceLabel}</strong>
        </div>
        <button
          aria-controls="event-ticket-sheet"
          aria-haspopup="dialog"
          aria-label={`Get tickets for ${eventTitle}`}
          className="event-ticket-dock-button"
          onClick={openSheet}
          type="button"
        >
          Get tickets
          <TicketArrowIcon />
        </button>
      </div>

      {desktopTickets && (
        <div className="event-ticket-desktop-content">
          <div className="ticket-panel event-ticket-panel event-ticket-desktop-card">
            <div className="ticket-panel-top">
              <div>
                <span className="section-kicker">Your way in</span>
                <strong>{priceLabel}</strong>
              </div>
              <span>{isDemo ? "Preview" : "Tickets"}</span>
            </div>
            <ul className="ticket-types">
              {desktopTickets.map((ticket) => (
                <li key={ticket.name}>
                  <span>{ticket.name}</span>
                  <strong>{ticket.priceLabel}</strong>
                </li>
              ))}
            </ul>
            <button
              className="button-primary"
              disabled={isDemo}
              onClick={openSheet}
              type="button"
            >
              {isDemo ? "Ticket sales are not open yet" : "Choose tickets"}
            </button>
            <p className="ticket-note">
              {isDemo
                ? "Checkout is not enabled for sample events."
                : "Secure checkout · No account needed"}
            </p>
          </div>
        </div>
      )}

      {isOpen && (
        <dialog
          aria-labelledby="event-ticket-sheet-title"
          className={`${styles.dialog} event-ticket-dialog${isVisible ? " is-visible" : ""}${isClosing ? " is-closing" : ""}`}
          id="event-ticket-sheet"
          onCancel={(event) => {
            event.preventDefault();
            closeSheet();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeSheet();
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              closeSheet();
            }
          }}
          ref={dialogRef}
        >
          <div className={`event-ticket-sheet ${styles.sheet}`}>
            <div className="event-ticket-sheet-handle" aria-hidden="true" />
            <header className="event-ticket-sheet-header">
              <div>
                <div className={styles.sheetEyebrow}>
                  <p className="section-kicker">Tickets for</p>
                  <span>{isDemo ? "Preview" : "Secure checkout"}</span>
                </div>
                <h2 id="event-ticket-sheet-title">{eventTitle}</h2>
              </div>
              <button
                aria-label="Close tickets"
                className="event-ticket-sheet-close"
                onClick={closeSheet}
                type="button"
              >
                <CloseIcon />
              </button>
            </header>
            <div
              className={`${styles.content}${isDemo ? ` ${styles.demoContent}` : ""}`}
            >
              {children}
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}

function TicketArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M10 3v14m-6-6 6 6 6-6" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="m5 5 10 10M15 5 5 15" />
    </svg>
  );
}
