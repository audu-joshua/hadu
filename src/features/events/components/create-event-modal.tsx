"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CreateEventForm } from "./create-event-form";

type CreateEventModalProps = {
  draftId?: string;
};

const CLOSE_ANIMATION_MS = 280;

export function CreateEventModal({ draftId }: CreateEventModalProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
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
      }
      document.body.style.overflow = previousOverflow;
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  function closeModal() {
    if (isClosing) {
      return;
    }

    setIsClosing(true);
    setIsVisible(false);
    closeTimerRef.current = window.setTimeout(() => {
      router.back();
    }, CLOSE_ANIMATION_MS);
  }

  return (
    <dialog
      aria-label="Create an event"
      className={`event-creator-dialog${isVisible ? " is-visible" : ""}${isClosing ? " is-closing" : ""}`}
      onCancel={(event) => {
        event.preventDefault();
        closeModal();
      }}
      ref={dialogRef}
    >
      <CreateEventForm draftId={draftId} onClose={closeModal} />
    </dialog>
  );
}
