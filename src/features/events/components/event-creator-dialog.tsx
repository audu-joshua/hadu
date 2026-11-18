"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

type EventCreatorDialogProps = {
  ariaLabel: string;
  children: ReactNode;
};

const CLOSE_ANIMATION_MS = 320;
const EventCreatorCloseContext = createContext<(() => void) | null>(null);

export function useEventCreatorDialogClose() {
  const closeDialog = useContext(EventCreatorCloseContext);
  if (!closeDialog) {
    throw new Error(
      "The event creator close action must be used inside its dialog.",
    );
  }

  return closeDialog;
}

export function EventCreatorDialog({
  ariaLabel,
  children,
}: EventCreatorDialogProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const isClosingRef = useRef(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    isClosingRef.current = false;
    setIsClosing(false);
    setIsVisible(false);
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
      isClosingRef.current = false;
      document.body.style.overflow = previousOverflow;
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  function closeDialog() {
    if (isClosingRef.current) {
      return;
    }

    isClosingRef.current = true;
    setIsClosing(true);
    setIsVisible(false);
    closeTimerRef.current = window.setTimeout(() => {
      router.back();
    }, CLOSE_ANIMATION_MS);
  }

  return (
    <dialog
      aria-label={ariaLabel}
      className={`event-creator-dialog${isVisible ? " is-visible" : ""}${isClosing ? " is-closing" : ""}`}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.defaultPrevented) {
          event.preventDefault();
          closeDialog();
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        closeDialog();
      }}
      ref={dialogRef}
    >
      <EventCreatorCloseContext.Provider value={closeDialog}>
        {children}
      </EventCreatorCloseContext.Provider>
    </dialog>
  );
}
