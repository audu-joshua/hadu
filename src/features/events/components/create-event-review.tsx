"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AppLoader } from "@/components/app-loader";
import { ButtonSpinner } from "@/components/button-spinner";
import { authClient } from "@/lib/auth/client";
import {
  formatEventDate,
  formatEventTime,
  formatNaira,
  getYolaDateKey,
} from "@/features/events/date-utils";
import {
  EVENT_DRAFT_STORAGE_PREFIX,
  isCreateEventTicketDraft,
  type CreateEventDraft,
} from "@/features/events/create-event-draft";
import {
  deleteEventPosterDraft,
  getEventPosterDraft,
} from "@/features/events/event-poster-drafts";
import { EventPoster } from "./event-poster";
import { EventCreatorChrome } from "./event-creator-chrome";

type SavedEvent = NonNullable<CreateEventDraft["savedEvent"]>;

type CreateEventReviewProps = {
  draftId: string;
  onClose?: () => void;
};

const SERVER_DRAFT_SNAPSHOT = "\u0000server";
const STORAGE_READ_ERROR = "\u0000error";

export function CreateEventReview({
  draftId,
  onClose,
}: CreateEventReviewProps) {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const storedDraft = useSyncExternalStore(
    subscribeToDraftStorage,
    () => readDraftSnapshot(draftId),
    () => SERVER_DRAFT_SNAPSHOT,
  );
  const [draftOverride, setDraftOverride] = useState<{
    draftId: string;
    draft: CreateEventDraft;
  } | null>(null);
  const [posterPreview, setPosterPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const posterPreviewRef = useRef<string | null>(null);

  const snapshot = parseDraftSnapshot(storedDraft, draftId);
  const draft =
    draftOverride?.draftId === draftId ? draftOverride.draft : snapshot.draft;
  const shouldLoadPoster = Boolean(
    draft && !draft.savedEvent?.posterImageUrl,
  );

  useEffect(() => {
    if (!shouldLoadPoster) {
      return;
    }

    let cancelled = false;
    void getEventPosterDraft(draftId)
      .then((file) => {
        if (cancelled || !file) {
          return;
        }

        const previewUrl = URL.createObjectURL(file);
        posterPreviewRef.current = previewUrl;
        setPosterPreview(previewUrl);
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMessage(
            "The event details are available, but we could not load the image saved in this browser.",
          );
        }
      });

    return () => {
      cancelled = true;
      if (posterPreviewRef.current) {
        URL.revokeObjectURL(posterPreviewRef.current);
        posterPreviewRef.current = null;
      }
    };
  }, [draftId, shouldLoadPoster]);

  async function saveDraftToAccount(currentDraft: CreateEventDraft) {
    const requestBody = new FormData();
    requestBody.append("event", JSON.stringify(currentDraft));
    const posterFile = await getEventPosterDraft(draftId);
    if (posterFile) {
      requestBody.append("poster", posterFile, posterFile.name);
    }

    const response = await fetch("/api/v1/events", {
      method: "POST",
      body: requestBody,
    });
    const result: unknown = await response.json();
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result));
    }

    const savedEvent = getSavedEvent(result);
    if (!savedEvent) {
      throw new Error("The event was not saved correctly. Please try again.");
    }

    const updatedDraft: CreateEventDraft = {
      ...currentDraft,
      savedEvent,
    };
    setDraftOverride({ draftId, draft: updatedDraft });
    try {
      window.localStorage.setItem(
        `${EVENT_DRAFT_STORAGE_PREFIX}${draftId}`,
        JSON.stringify(updatedDraft),
      );
    } catch {
      setErrorMessage(
        "Your event was saved to your account, but this browser could not update its local preview.",
      );
    }

    if (posterFile) {
      try {
        await deleteEventPosterDraft(draftId);
      } catch {
        setErrorMessage(
          "Your event was saved, but its local image copy could not be removed from this browser.",
        );
      }
    }

    return updatedDraft;
  }

  async function saveDraft() {
    if (!draft || saving || draft.savedEvent || draft.submittedForReview) {
      return;
    }

    setSaving(true);
    setErrorMessage(null);

    try {
      await saveDraftToAccount(draft);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "We could not save your event draft. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function saveAndSubmit() {
    if (!draft || saving || draft.submittedForReview) {
      return;
    }

    setSaving(true);
    setErrorMessage(null);

    try {
      const savedDraft = draft.savedEvent
        ? draft
        : await saveDraftToAccount(draft);
      if (!savedDraft.savedEvent) {
        throw new Error("The event was not saved correctly. Please try again.");
      }

      const response = await fetch(
        `/api/v1/organizer/events/${encodeURIComponent(savedDraft.savedEvent.id)}/submit`,
        { method: "POST" },
      );
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(getApiErrorMessage(result));
      }

      const submittedDraft: CreateEventDraft = {
        ...savedDraft,
        submittedForReview: true,
      };
      setDraftOverride({ draftId, draft: submittedDraft });
      try {
        window.localStorage.setItem(
          `${EVENT_DRAFT_STORAGE_PREFIX}${draftId}`,
          JSON.stringify(submittedDraft),
        );
      } catch {
        setErrorMessage(
          "Your event was submitted for review, but this browser could not update the local preview.",
        );
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "We could not submit your event for review. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (storedDraft === SERVER_DRAFT_SNAPSHOT || sessionPending) {
    return (
      <main aria-busy="true" className="event-creator-shell">
        <AppLoader
          className="app-loader--fill"
          label="Loading your event preview"
        />
      </main>
    );
  }

  if (!draft) {
    return (
      <div className="event-creator">
        <EventCreatorChrome
          backHref="/create-event"
          backLabel="Back to event details"
          step={4}
        />
        <section className="create-event-message">
          <p className="section-kicker">Event preview</p>
          <h1>Your draft isn’t here</h1>
          <p role="alert">{errorMessage ?? snapshot.error}</p>
          <Link className="button-primary" href="/create-event">
            Start a new event
          </Link>
        </section>
      </div>
    );
  }

  const startsAt = toYolaDateTime(draft.startDate, draft.startTime);
  const endsAt = toYolaDateTime(draft.endDate, draft.endTime);
  const eventPoster = {
    title: draft.title,
    posterTheme: "sunset" as const,
    posterEyebrow: draft.category,
    posterTitle: [draft.title],
    posterImageUrl: draft.savedEvent?.posterImageUrl ?? posterPreview,
  };
  const returnTo = `/create-event/review/${draftId}`;
  const editHref = draft.savedEvent
    ? `/dashboard/events/${encodeURIComponent(draft.savedEvent.id)}/edit`
    : `/create-event?draft=${encodeURIComponent(draftId)}`;

  return (
    <div className="event-creator">
      <EventCreatorChrome
        backHref={onClose ? undefined : editHref}
        backLabel="Edit event details"
        onClose={onClose}
        step={4}
      />
      <div className="event-creator-preview-content">
        <div className="event-creator-step">
          <p className="section-kicker">
            {draft.submittedForReview
              ? "Submitted for review"
              : draft.savedEvent
                ? "Draft saved"
                : "Your private preview"}
          </p>
          <h1>
            {draft.submittedForReview
              ? "Your event is in review."
              : draft.savedEvent
                ? "Your event is saved."
                : "Take a look."}
          </h1>
          <p className="event-creator-description">
            {draft.submittedForReview
              ? "Your event has been submitted directly to the review queue. It will stay private until approved."
              : draft.savedEvent
              ? "This event is saved to your account as a private draft. It is not listed publicly."
              : "Review the event details before deciding whether to save them to an account."}
          </p>
        </div>
        <div className="create-event-review-layout">
          <section
            className="create-event-preview"
            aria-label="Event details preview"
          >
            <EventPoster
              className="detail-poster"
              event={eventPoster}
              badge="Draft preview"
            />
            <div className="detail-content">
              <p className="event-card-meta">
                <span>{draft.category}</span>
                <span>{draft.savedEvent ? "Private draft" : "Not published"}</span>
              </p>
              <h2>{draft.title}</h2>
              <p className="detail-summary">{draft.aboutEvent}</p>
              <ul className="detail-facts">
                <li className="detail-fact">
                  <span className="fact-icon" aria-hidden="true">
                    <CalendarIcon />
                  </span>
                  <div>
                    <span>Date and time</span>
                    <strong>
                      {startsAt
                        ? `${formatEventDate(startsAt)} · ${formatEventTime(startsAt)}`
                        : "Date to be confirmed"}
                      {endsAt
                        ? ` – ${
                            startsAt && getYolaDateKey(startsAt) !== getYolaDateKey(endsAt)
                              ? `${formatEventDate(endsAt)} · `
                              : ""
                          }${formatEventTime(endsAt)}`
                        : ""}
                    </strong>
                  </div>
                </li>
                <li className="detail-fact">
                  <span className="fact-icon" aria-hidden="true">
                    <LocationIcon />
                  </span>
                  <div>
                    <span>Location</span>
                    <strong>
                      {draft.venueName}, {draft.venueArea}, Yola
                    </strong>
                  </div>
                </li>
                <li className="detail-fact">
                  <span className="fact-icon" aria-hidden="true">
                    <ContactIcon />
                  </span>
                  <div>
                    <span>Contact</span>
                    <a href={`mailto:${draft.contactEmail}`}>
                      {draft.contactEmail}
                    </a>
                    <a href={`tel:${draft.contactPhone}`}>
                      {draft.contactPhone}
                    </a>
                  </div>
                </li>
              </ul>
            </div>
            {draft.ticketTypes?.length ? (
              <section
                aria-label="Ticket options"
                className="create-event-preview-tickets"
              >
                <h3>Tickets</h3>
                <ul>
                  {draft.ticketTypes.map((ticket) => (
                    <li key={ticket.name}>
                      <div>
                        <strong>{ticket.name}</strong>
                        <span>
                          {ticket.quantity} available · {ticket.minPerOrder}–
                          {ticket.maxPerOrder} per order
                        </span>
                        {(ticket.salesStartDate || ticket.salesEndDate) && (
                          <span>
                            Sales{" "}
                            {ticket.salesStartDate
                              ? `from ${formatEventDate(
                                  toYolaDateTime(ticket.salesStartDate, "12:00")!,
                                )}`
                              : ""}
                            {ticket.salesStartDate && ticket.salesEndDate
                              ? " · "
                              : ""}
                            {ticket.salesEndDate
                              ? `until ${formatEventDate(
                                  toYolaDateTime(ticket.salesEndDate, "12:00")!,
                                )}`
                              : ""}
                          </span>
                        )}
                      </div>
                      <strong>
                        {ticket.priceNgn === 0
                          ? "Free"
                          : formatNaira(ticket.priceNgn)}
                      </strong>
                    </li>
                  ))}
                </ul>
              </section>
            ) : (
              <p className="create-event-ticket-warning">
                This older draft has no ticket options. Edit the event to add
                tickets before saving it.
              </p>
            )}
          </section>
          <aside className="create-event-save-panel">
            <p className="section-kicker">What happens next?</p>
            {draft.submittedForReview ? (
              <>
                <h2>Submitted for review</h2>
                <p>
                  We’ll show the review status in your organizer dashboard.
                  Your event will become public only after the required reviews.
                </p>
                <Link className="button-primary" href="/dashboard">
                  Go to your dashboard
                </Link>
              </>
            ) : session?.user ? (
              <>
                <h2>{draft.savedEvent ? "Draft saved" : "Save or submit"}</h2>
                <p>
                  {draft.savedEvent
                    ? "This event is attached to your organizer account and stays private until review."
                    : "Save a private draft for later, or submit it directly for review."}
                </p>
                <div className="create-event-review-actions">
                  <Link
                    className="button-secondary"
                    href={editHref}
                    replace={Boolean(onClose)}
                  >
                    Edit event
                  </Link>
                  {draft.savedEvent ? (
                    <p className="create-event-saved-note" role="status">
                      Draft saved to your account
                    </p>
                  ) : (
                    <button
                      className="button-secondary"
                      disabled={saving}
                      onClick={saveDraft}
                      type="button"
                    >
                      {saving ? (
                        <ButtonSpinner label="Saving event draft" />
                      ) : (
                        "Save draft"
                      )}
                    </button>
                  )}
                  <button
                    className="button-primary"
                    disabled={saving}
                    onClick={saveAndSubmit}
                    type="button"
                  >
                    {saving ? (
                      <ButtonSpinner label="Submitting event for review" />
                    ) : (
                      "Save and submit"
                    )}
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2>Ready to keep it?</h2>
                <p>
                  Create an account or sign in only when you want to save this
                  event to your organiser account.
                </p>
                <Link
                  className="button-primary"
                  href={`/auth/sign-up?returnTo=${encodeURIComponent(returnTo)}`}
                >
                  Create account to save
                </Link>
                <Link
                  className="button-secondary"
                  href={`/auth/sign-in?returnTo=${encodeURIComponent(returnTo)}`}
                >
                  I already have an account
                </Link>
                <Link
                  className="button-secondary"
                  href={editHref}
                  replace={Boolean(onClose)}
                >
                  Edit event
                </Link>
              </>
            )}
            {errorMessage && (
              <p className="auth-error" role="alert">
                {errorMessage}
              </p>
            )}
            <p className="create-event-private-note">
              Creating a preview does not publish your event. Public listings
              require organiser and event review.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}

function isCreateEventDraft(value: unknown): value is CreateEventDraft {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const draft = value as Record<string, unknown>;
  return (
    typeof draft.draftId === "string" &&
    typeof draft.title === "string" &&
    typeof draft.aboutEvent === "string" &&
    typeof draft.category === "string" &&
    typeof draft.contactEmail === "string" &&
    typeof draft.contactPhone === "string" &&
    typeof draft.startDate === "string" &&
    typeof draft.startTime === "string" &&
    typeof draft.endDate === "string" &&
    typeof draft.endTime === "string" &&
    typeof draft.venueName === "string" &&
    typeof draft.venueArea === "string" &&
    (!("submittedForReview" in draft) ||
      typeof draft.submittedForReview === "boolean") &&
    (!("ticketTypes" in draft) ||
      (Array.isArray(draft.ticketTypes) &&
        draft.ticketTypes.every(isCreateEventTicketDraft))) &&
    (!("savedEvent" in draft) || isSavedEvent(draft.savedEvent))
  );
}

function isSavedEvent(value: unknown): value is SavedEvent {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  return (
    "id" in value &&
    typeof value.id === "string" &&
    "slug" in value &&
    typeof value.slug === "string" &&
    "status" in value &&
    (value.status === "draft" || value.status === "changes_requested") &&
    "posterImageUrl" in value &&
    (typeof value.posterImageUrl === "string" || value.posterImageUrl === null)
  );
}

function subscribeToDraftStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

function readDraftSnapshot(draftId: string) {
  try {
    return window.localStorage.getItem(
      `${EVENT_DRAFT_STORAGE_PREFIX}${draftId}`,
    );
  } catch {
    return STORAGE_READ_ERROR;
  }
}

function parseDraftSnapshot(
  snapshot: string | null,
  draftId: string,
): { draft: CreateEventDraft | null; error: string | null } {
  if (snapshot === STORAGE_READ_ERROR) {
    return {
      draft: null,
      error:
        "We could not load this draft from your browser. Check your browser storage settings and try again.",
    };
  }

  if (snapshot === null) {
    return {
      draft: null,
      error:
        "This draft is not available in this browser. Start a new event preview to continue.",
    };
  }

  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (!isCreateEventDraft(parsed) || parsed.draftId !== draftId) {
      return {
        draft: null,
        error: "This draft could not be read. Start a new event preview to continue.",
      };
    }

    return { draft: parsed, error: null };
  } catch {
    return {
      draft: null,
      error: "This draft could not be read. Start a new event preview to continue.",
    };
  }
}

function getSavedEvent(value: unknown): SavedEvent | null {
  if (typeof value !== "object" || value === null || !("data" in value)) {
    return null;
  }

  const data = value.data;
  if (
    typeof data !== "object" ||
    data === null ||
    !("id" in data) ||
    typeof data.id !== "string" ||
    !("slug" in data) ||
    typeof data.slug !== "string" ||
    !("status" in data) ||
    (data.status !== "draft" && data.status !== "changes_requested") ||
    !("posterImageUrl" in data) ||
    (typeof data.posterImageUrl !== "string" && data.posterImageUrl !== null)
  ) {
    return null;
  }

  return {
    id: data.id,
    slug: data.slug,
    status: data.status,
    posterImageUrl: data.posterImageUrl,
  };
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

  return "We could not save your event draft. Please try again.";
}

function toYolaDateTime(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    return null;
  }

  const value = new Date(`${date}T${time}:00+01:00`);
  return Number.isNaN(value.getTime()) ? null : value.toISOString();
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3.5" y="5" width="17" height="16" rx="2.5" />
      <path d="M7.5 3.5v3M16.5 3.5v3M4 9.5h16M8 13h3M8 16.5h3" />
    </svg>
  );
}

function LocationIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M20 10.1c0 5.2-8 11-8 11s-8-5.8-8-11a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

function ContactIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  );
}
