"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { ButtonSpinner } from "@/components/button-spinner";
import { authClient } from "@/lib/auth/client";
import { normalizeNigerianPhoneNumber } from "@/features/events/contact-validation";
import { EVENT_CATEGORIES, type EventCategory } from "@/features/events/types";
import { getYolaDateKey } from "@/features/events/date-utils";
import {
  EVENT_DRAFT_STORAGE_PREFIX,
  isCreateEventTicketDraft,
  type CreateEventTicketDraft,
  type CreateEventDraft,
} from "@/features/events/create-event-draft";
import {
  getEventPosterDraft,
  saveEventPosterDraft,
} from "@/features/events/event-poster-drafts";
import { EventDatePicker } from "./event-date-picker";
import { EventCreatorChrome } from "./event-creator-chrome";
import { EventTimePicker } from "./event-time-picker";
import { NigerianPhoneInput } from "./nigerian-phone-input";

const MAX_POSTER_SIZE = 4 * 1024 * 1024;
const ACCEPTED_POSTER_TYPES = ["image/jpeg", "image/png", "image/webp"];

type EventDetails = Pick<
  CreateEventDraft,
  "title" | "aboutEvent" | "category" | "contactEmail" | "contactPhone"
>;
type EventSchedule = Pick<
  CreateEventDraft,
  | "startDate"
  | "startTime"
  | "endDate"
  | "endTime"
  | "venueName"
  | "venueArea"
>;

type TicketFormValue = {
  id: string;
  name: string;
  isPaid: boolean;
  priceNgn: string;
  quantity: string;
  salesStartDate: string;
  salesEndDate: string;
  minPerOrder: string;
  maxPerOrder: string;
};

const emptyDetails: EventDetails = {
  title: "",
  aboutEvent: "",
  category: "Music & live",
  contactEmail: "",
  contactPhone: "",
};

const emptySchedule: EventSchedule = {
  startDate: "",
  startTime: "",
  endDate: "",
  endTime: "",
  venueName: "",
  venueArea: "",
};

type CreateEventFormProps = {
  draftId?: string;
  initialDraft?: CreateEventDraft;
  closeHref?: string;
  onClose?: () => void;
};

export function CreateEventForm({
  draftId,
  initialDraft,
  closeHref,
  onClose,
}: CreateEventFormProps) {
  const router = useRouter();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const closeRequestedRef = useRef(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [today] = useState(() => getYolaDateKey(new Date()));
  const [details, setDetails] = useState<EventDetails>(() =>
    initialDraft
      ? {
          title: initialDraft.title,
          aboutEvent: initialDraft.aboutEvent,
          category: initialDraft.category,
          contactEmail: initialDraft.contactEmail,
          contactPhone: initialDraft.contactPhone,
        }
      : emptyDetails,
  );
  const [schedule, setSchedule] = useState<EventSchedule>(() =>
    initialDraft
      ? {
          startDate: initialDraft.startDate,
          startTime: initialDraft.startTime,
          endDate: initialDraft.endDate,
          endTime: initialDraft.endTime,
          venueName: initialDraft.venueName,
          venueArea: initialDraft.venueArea,
        }
      : emptySchedule,
  );
  const [ticketOptions, setTicketOptions] = useState<TicketFormValue[]>(() =>
    initialDraft?.ticketTypes?.length
      ? initialDraft.ticketTypes.map((ticket, index) =>
          toTicketFormValue(ticket, index),
        )
      : [createTicketFormValue("ticket-1")],
  );
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterPreview, setPosterPreview] = useState<string | null>(
    initialDraft?.savedEvent?.posterImageUrl ?? null,
  );
  const [draftLoaded, setDraftLoaded] = useState(
    !draftId || Boolean(initialDraft),
  );
  const [organizerPhone, setOrganizerPhone] = useState<string | null>(null);
  const [contactEmailEdited, setContactEmailEdited] = useState(false);
  const [contactPhoneEdited, setContactPhoneEdited] = useState(false);
  const [removeExistingPoster, setRemoveExistingPoster] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [contactAutofillNotice, setContactAutofillNotice] = useState<
    string | null
  >(null);
  const posterPreviewRef = useRef<string | null>(null);
  const contactEmail = contactEmailEdited
    ? details.contactEmail
    : details.contactEmail || session?.user?.email || "";
  const contactPhone = contactPhoneEdited
    ? details.contactPhone
    : details.contactPhone || organizerPhone || "";

  useEffect(() => {
    if (
      !draftLoaded ||
      sessionPending ||
      !session?.user ||
      details.contactPhone
    ) {
      return;
    }

    let cancelled = false;
    void fetch("/api/v1/organizers/contact-default", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("The saved organizer phone could not be loaded.");
        }

        const result: unknown = await response.json();
        return getOrganizerContactPhone(result);
      })
      .then((contactPhone) => {
        if (!cancelled && contactPhone) {
          setOrganizerPhone(contactPhone);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setContactAutofillNotice(
            "We could not load your saved organizer phone. Enter the event contact number below.",
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [details.contactPhone, draftLoaded, session?.user, sessionPending]);

  useEffect(
    () => () => {
      if (posterPreviewRef.current) {
        URL.revokeObjectURL(posterPreviewRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    if (!draftId || initialDraft) {
      return;
    }

    let cancelled = false;
    void Promise.resolve()
      .then(() =>
        window.localStorage.getItem(`${EVENT_DRAFT_STORAGE_PREFIX}${draftId}`),
      )
      .then((saved) => {
        if (cancelled || !saved) {
          return null;
        }

        const parsed: unknown = JSON.parse(saved);
        if (!isCreateEventDraft(parsed) || parsed.draftId !== draftId) {
          setErrorMessage("This event draft could not be loaded for editing.");
          return null;
        }

        setDetails({
          title: parsed.title,
          aboutEvent: parsed.aboutEvent,
          category: parsed.category,
          contactEmail: parsed.contactEmail,
          contactPhone: parsed.contactPhone,
        });
        setSchedule({
          startDate: parsed.startDate,
          startTime: parsed.startTime,
          endDate: parsed.endDate,
          endTime: parsed.endTime,
          venueName: parsed.venueName,
          venueArea: parsed.venueArea,
        });
        setTicketOptions(
          parsed.ticketTypes?.length
            ? parsed.ticketTypes.map((ticket, index) =>
                toTicketFormValue(ticket, index),
              )
            : [createTicketFormValue("ticket-1")],
        );

        return getEventPosterDraft(draftId);
      })
      .then((file) => {
        if (cancelled || !file) {
          return;
        }

        const previewUrl = URL.createObjectURL(file);
        posterPreviewRef.current = previewUrl;
        setPosterPreview(previewUrl);
        setPosterFile(file);
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMessage(
            "We could not load this draft from your browser. You can still start a new event preview.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setDraftLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [draftId, initialDraft]);

  function changeStep(nextStep: 1 | 2 | 3) {
    if (contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
    setStep(nextStep);
  }

  function handleDetailsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    changeStep(2);
  }

  function validateSchedule() {
    const startsAt = parseYolaDateTime(schedule.startDate, schedule.startTime);
    if (!startsAt || startsAt <= new Date()) {
      setErrorMessage(
        "Choose a valid event date and a start time in the future.",
      );
      return false;
    }

    const hasEndDate = Boolean(schedule.endDate);
    const hasEndTime = Boolean(schedule.endTime);
    if (hasEndDate !== hasEndTime) {
      setErrorMessage("Choose both an end date and time, or leave both blank.");
      return false;
    }

    const endsAt =
      hasEndDate && hasEndTime
        ? parseYolaDateTime(schedule.endDate, schedule.endTime)
        : null;
    if (hasEndDate && (!endsAt || endsAt <= startsAt)) {
      setErrorMessage("The event end time must be after its start time.");
      return false;
    }

    return true;
  }

  function handleScheduleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    if (!validateSchedule()) {
      return;
    }
    changeStep(3);
  }

  async function handleTicketSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    closeRequestedRef.current = false;
    const validatedTickets = validateTicketOptions(ticketOptions);
    if (!validatedTickets) {
      setErrorMessage(
        "Check each ticket name, price, quantity, order limit, and sales period.",
      );
      return;
    }

    const normalizedContactPhone =
      normalizeNigerianPhoneNumber(contactPhone);
    if (!normalizedContactPhone) {
      setErrorMessage("Enter a valid 10-digit Nigerian phone number.");
      return;
    }

    const newDraftId = draftId ?? crypto.randomUUID();
    let draft: CreateEventDraft = {
      draftId: newDraftId,
      ...details,
      contactEmail,
      contactPhone: normalizedContactPhone,
      ...schedule,
      ticketTypes: validatedTickets,
      ...(initialDraft?.savedEvent
        ? { savedEvent: initialDraft.savedEvent }
        : {}),
    };
    setIsSaving(true);

    try {
      if (draft.savedEvent) {
        const requestBody = new FormData();
        requestBody.append("event", JSON.stringify(draft));
        if (posterFile) {
          requestBody.append("poster", posterFile, posterFile.name);
        }
        if (removeExistingPoster) {
          requestBody.append("removePoster", "true");
        }

        const response = await fetch(
          `/api/v1/organizer/events/${encodeURIComponent(draft.savedEvent.id)}`,
          { method: "PATCH", body: requestBody },
        );
        const result: unknown = await response.json();
        if (!response.ok) {
          throw new Error(getApiErrorMessage(result));
        }

        const savedEvent = parseSavedEvent(result);
        if (!savedEvent) {
          throw new Error("The event draft was not updated correctly.");
        }
        draft = { ...draft, savedEvent };
      } else if (posterFile) {
        await saveEventPosterDraft(newDraftId, posterFile);
      }
      if (closeRequestedRef.current) {
        return;
      }

      window.localStorage.setItem(
        `${EVENT_DRAFT_STORAGE_PREFIX}${newDraftId}`,
        JSON.stringify(draft),
      );
      const reviewHref = `/create-event/review/${newDraftId}`;
      if (onClose) {
        router.replace(reviewHref);
      } else {
        router.push(reviewHref);
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "We could not save this preview. Please try again.",
      );
      setIsSaving(false);
    }
  }

  function updateTicket(
    index: number,
    field: keyof Omit<TicketFormValue, "id">,
    value: string | boolean,
  ) {
    setTicketOptions((current) =>
      current.map((ticket, ticketIndex) =>
        ticketIndex === index ? { ...ticket, [field]: value } : ticket,
      ),
    );
  }

  function handlePosterChange(event: ChangeEvent<HTMLInputElement>) {
    setErrorMessage(null);
    const file = event.currentTarget.files?.[0] ?? null;
    if (!file) {
      return;
    }

    if (!ACCEPTED_POSTER_TYPES.includes(file.type)) {
      setErrorMessage("Choose a JPG, PNG, or WebP image.");
      event.currentTarget.value = "";
      return;
    }

    if (file.size > MAX_POSTER_SIZE) {
      setErrorMessage("Choose an image smaller than 4 MB.");
      event.currentTarget.value = "";
      return;
    }

    if (posterPreviewRef.current) {
      URL.revokeObjectURL(posterPreviewRef.current);
    }

    const previewUrl = URL.createObjectURL(file);
    posterPreviewRef.current = previewUrl;
    setPosterPreview(previewUrl);
    setPosterFile(file);
    setRemoveExistingPoster(false);
  }

  function clearPoster() {
    if (posterPreviewRef.current) {
      URL.revokeObjectURL(posterPreviewRef.current);
      posterPreviewRef.current = null;
    }
    setPosterPreview(null);
    setPosterFile(null);
    setRemoveExistingPoster(Boolean(initialDraft?.savedEvent?.posterImageUrl));
  }

  function closeEventCreator() {
    closeRequestedRef.current = true;
    onClose?.();
  }

  return (
    <div className="event-creator">
      <EventCreatorChrome
        closeHref={onClose ? undefined : closeHref ?? "/"}
        closeLabel="Close event creator"
        onClose={onClose ? closeEventCreator : undefined}
        step={step}
      />
      <div className="event-creator-content" ref={contentRef}>
        {step === 1 ? (
          <section
            className="event-creator-step event-creator-step-details"
            key="event-details"
          >
            <h1>Tell us about your event.</h1>
            <form className="event-creator-form" onSubmit={handleDetailsSubmit}>
              <label className="create-event-field event-name-field">
                <span>Event name</span>
                <input
                  autoComplete="off"
                  maxLength={180}
                  minLength={2}
                  onChange={(event) => {
                    const title = event.currentTarget.value;
                    setDetails((current) => ({
                      ...current,
                      title,
                    }));
                  }}
                  placeholder="e.g. Yola Creative Nights"
                  required
                  value={details.title}
                />
              </label>
              <label className="create-event-field event-category-field">
                <span>Category</span>
                <EventCategoryPicker
                  onChange={(category) =>
                    setDetails((current) => ({ ...current, category }))
                  }
                  value={details.category}
                />
              </label>
              <div className="event-contact-grid">
                <label className="create-event-field">
                  <span>Contact email</span>
                  <input
                    autoComplete="email"
                    maxLength={254}
                    onChange={(event) => {
                      setContactEmailEdited(true);
                      const contactEmail = event.currentTarget.value;
                      setDetails((current) => ({ ...current, contactEmail }));
                    }}
                    placeholder="you@example.com"
                    required
                    type="email"
                    value={contactEmail}
                  />
                </label>
                <label className="create-event-field">
                  <span>Contact phone</span>
                  <NigerianPhoneInput
                    id="event-contact-phone"
                    onChange={(nationalNumber) => {
                      setContactPhoneEdited(true);
                      setDetails((current) => ({
                        ...current,
                        contactPhone: nationalNumber,
                      }));
                    }}
                    required
                    value={contactPhone}
                  />
                </label>
              </div>
              {contactAutofillNotice && (
                <p className="create-event-contact-notice" role="status">
                  {contactAutofillNotice}
                </p>
              )}
              <label className="create-event-field event-about-field">
                <span>About the event</span>
                <textarea
                  maxLength={5000}
                  minLength={10}
                  onChange={(event) => {
                    const aboutEvent = event.currentTarget.value;
                    setDetails((current) => ({
                      ...current,
                      aboutEvent,
                    }));
                  }}
                  placeholder="What can people look forward to?"
                  required
                  rows={5}
                  value={details.aboutEvent}
                />
              </label>
              <div className="create-event-field event-poster-field">
                <span>
                  Event image <span className="optional-label">Optional</span>
                </span>
                <label className="event-poster-picker">
                  {posterPreview ? (
                    <>
                      <Image
                        alt=""
                        className="event-poster-picker-image"
                        height={480}
                        src={posterPreview}
                        unoptimized
                        width={720}
                      />
                      <span className="event-poster-picker-copy">
                        <strong>{posterFile?.name}</strong>
                        <span>Choose a different image</span>
                      </span>
                    </>
                  ) : (
                    <span className="event-poster-picker-copy">
                      <strong>Add an event poster or cover image</strong>
                      <span>JPG, PNG or WebP · up to 4 MB</span>
                    </span>
                  )}
                  <input
                    accept="image/jpeg,image/png,image/webp"
                    aria-label="Attach an event poster or cover image"
                    onChange={handlePosterChange}
                    type="file"
                  />
                </label>
                {posterPreview && (
                  <button
                    className="event-poster-remove"
                    onClick={clearPoster}
                    type="button"
                  >
                    Remove image
                  </button>
                )}
              </div>
              <p className="event-creator-field-note">
                Your image stays in this browser until you sign in and save the
                event.
              </p>
              <div className="event-creator-actions">
                <span />
                <button className="button-primary" type="submit">
                  Continue
                  <ChevronRight />
                </button>
              </div>
            </form>
          </section>
        ) : step === 2 ? (
          <section className="event-creator-step" key="event-dates">
            <h1>Where and when?</h1>
            <form className="event-creator-form" onSubmit={handleScheduleSubmit}>
              <div className="event-creator-date-grid">
                <div className="create-event-field">
                  <EventDatePicker
                    id="event-start-date"
                    label="Start date"
                    minDate={today}
                    onChange={(startDate) =>
                      setSchedule((current) => ({ ...current, startDate }))
                    }
                    value={schedule.startDate}
                  />
                </div>
                <div className="create-event-field event-time-field">
                  <EventTimePicker
                    id="event-start-time"
                    label="Start time"
                    onChange={(startTime) =>
                      setSchedule((current) => ({ ...current, startTime }))
                    }
                    value={schedule.startTime}
                  />
                </div>
                <div className="create-event-field">
                  <EventDatePicker
                    id="event-end-date"
                    label="End date (optional)"
                    minDate={schedule.startDate || today}
                    allowClear
                    onChange={(endDate) =>
                      setSchedule((current) => ({ ...current, endDate }))
                    }
                    value={schedule.endDate}
                  />
                </div>
                <div className="create-event-field event-time-field">
                  <EventTimePicker
                    id="event-end-time"
                    label="End time (optional)"
                    allowClear
                    onChange={(endTime) =>
                      setSchedule((current) => ({ ...current, endTime }))
                    }
                    value={schedule.endTime}
                  />
                </div>
              </div>
              <label className="create-event-field">
                <span>Venue</span>
                <input
                  autoComplete="off"
                  maxLength={180}
                  minLength={2}
                  onChange={(event) => {
                    const venueName = event.currentTarget.value;
                    setSchedule((current) => ({
                      ...current,
                      venueName,
                    }));
                  }}
                  placeholder="Venue name"
                  required
                  value={schedule.venueName}
                />
              </label>
              <label className="create-event-field">
                <span>Area in Yola</span>
                <input
                  autoComplete="address-level2"
                  maxLength={120}
                  minLength={2}
                  onChange={(event) => {
                    const venueArea = event.currentTarget.value;
                    setSchedule((current) => ({
                      ...current,
                      venueArea,
                    }));
                  }}
                  placeholder="e.g. Jimeta"
                  required
                  value={schedule.venueArea}
                />
              </label>
              {errorMessage && (
                <p className="auth-error" role="alert">
                  {errorMessage}
                </p>
              )}
              <div className="event-creator-actions">
                <button
                  className="button-secondary"
                  onClick={() => {
                    setErrorMessage(null);
                    changeStep(1);
                  }}
                  type="button"
                >
                  Back
                </button>
                <button className="button-primary" type="submit">
                  Continue to tickets
                  <ChevronRight />
                </button>
              </div>
            </form>
          </section>
        ) : (
          <section className="event-creator-step" key="event-tickets">
            <p className="section-kicker">Tickets and pricing</p>
            <h1>Set up your tickets.</h1>
            <p className="event-creator-description">
              Add ticket options now. Payment setup for paid events can wait
              until you create an account.
            </p>
            <form className="event-creator-form" onSubmit={handleTicketSubmit}>
              <div className="event-ticket-list">
                {ticketOptions.map((ticket, index) => (
                  <fieldset className="event-ticket-card" key={ticket.id}>
                    <legend>Ticket {index + 1}</legend>
                    <div className="event-ticket-card-header">
                      <label className="create-event-field">
                        <span>Ticket name</span>
                        <input
                          autoComplete="off"
                          maxLength={120}
                          minLength={2}
                          onChange={(event) =>
                            updateTicket(index, "name", event.currentTarget.value)
                          }
                          placeholder="e.g. Regular, VIP, Early Bird"
                          required
                          value={ticket.name}
                        />
                      </label>
                      <div className="event-ticket-pricing">
                        <span>Price type</span>
                        <div
                          aria-label={`${ticket.name || `Ticket ${index + 1}`} price type`}
                          className="event-ticket-price-toggle"
                          role="group"
                        >
                          <button
                            aria-pressed={!ticket.isPaid}
                            onClick={() => {
                              updateTicket(index, "isPaid", false);
                              updateTicket(index, "priceNgn", "0");
                            }}
                            type="button"
                          >
                            Free
                          </button>
                          <button
                            aria-pressed={ticket.isPaid}
                            onClick={() => {
                              updateTicket(index, "isPaid", true);
                              if (!ticket.priceNgn || ticket.priceNgn === "0") {
                                updateTicket(index, "priceNgn", "");
                              }
                            }}
                            type="button"
                          >
                            Paid
                          </button>
                        </div>
                        {ticket.isPaid ? (
                          <label className="create-event-field">
                            <span>Price (₦)</span>
                            <input
                              inputMode="numeric"
                              max="2147483647"
                              min="1"
                              onChange={(event) =>
                                updateTicket(
                                  index,
                                  "priceNgn",
                                  event.currentTarget.value,
                                )
                              }
                              placeholder="5000"
                              required
                              step="1"
                              type="number"
                              value={ticket.priceNgn}
                            />
                          </label>
                        ) : (
                          <p className="event-ticket-free-note">
                            No payment setup needed for free tickets.
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="event-ticket-order-grid">
                      <label className="create-event-field">
                        <span>Quantity available</span>
                        <input
                          inputMode="numeric"
                          max="2147483647"
                          min="1"
                          onChange={(event) =>
                            updateTicket(
                              index,
                              "quantity",
                              event.currentTarget.value,
                            )
                          }
                          placeholder="100"
                          required
                          step="1"
                          type="number"
                          value={ticket.quantity}
                        />
                      </label>
                      <label className="create-event-field">
                        <span>Minimum per order</span>
                        <input
                          inputMode="numeric"
                          max="2147483647"
                          min="1"
                          onChange={(event) =>
                            updateTicket(
                              index,
                              "minPerOrder",
                              event.currentTarget.value,
                            )
                          }
                          required
                          step="1"
                          type="number"
                          value={ticket.minPerOrder}
                        />
                      </label>
                      <label className="create-event-field">
                        <span>Maximum per order</span>
                        <input
                          inputMode="numeric"
                          max="2147483647"
                          min="1"
                          onChange={(event) =>
                            updateTicket(
                              index,
                              "maxPerOrder",
                              event.currentTarget.value,
                            )
                          }
                          required
                          step="1"
                          type="number"
                          value={ticket.maxPerOrder}
                        />
                      </label>
                    </div>
                    <details className="event-ticket-sales">
                      <summary>Set sales dates (optional)</summary>
                      <div className="event-ticket-sales-grid">
                        <div className="create-event-field">
                          <EventDatePicker
                            allowClear
                            id={`${ticket.id}-sales-start`}
                            label="Sales start"
                            minDate={today}
                            onChange={(salesStartDate) =>
                              updateTicket(index, "salesStartDate", salesStartDate)
                            }
                            value={ticket.salesStartDate}
                          />
                        </div>
                        <div className="create-event-field">
                          <EventDatePicker
                            allowClear
                            id={`${ticket.id}-sales-end`}
                            label="Sales end"
                            minDate={ticket.salesStartDate || today}
                            onChange={(salesEndDate) =>
                              updateTicket(index, "salesEndDate", salesEndDate)
                            }
                            value={ticket.salesEndDate}
                          />
                        </div>
                      </div>
                    </details>
                    {ticketOptions.length > 1 && (
                      <button
                        aria-label={`Remove ticket ${index + 1}`}
                        className="event-ticket-remove"
                        onClick={() =>
                          setTicketOptions((current) =>
                            current.filter((_, ticketIndex) => ticketIndex !== index),
                          )
                        }
                        type="button"
                      >
                        Remove ticket
                      </button>
                    )}
                  </fieldset>
                ))}
              </div>
              <button
                className="button-secondary event-ticket-add"
                onClick={() =>
                  setTicketOptions((current) => [
                    ...current,
                    createTicketFormValue(`ticket-${crypto.randomUUID()}`),
                  ])
                }
                type="button"
              >
                Add another ticket type
              </button>
              {errorMessage && (
                <p className="auth-error" role="alert">
                  {errorMessage}
                </p>
              )}
              <div className="event-creator-actions">
                <button
                  className="button-secondary"
                  onClick={() => {
                    setErrorMessage(null);
                    changeStep(2);
                  }}
                  type="button"
                >
                  Back
                </button>
                <button
                  className="button-primary"
                  disabled={isSaving}
                  type="submit"
                >
                  {isSaving ? (
                    <ButtonSpinner label="Preparing event preview" />
                  ) : (
                    <>
                      Preview your event
                      <ChevronRight />
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        )}
        {step === 1 && errorMessage && (
          <p className="auth-error" role="alert">
            {errorMessage}
          </p>
        )}
      </div>
    </div>
  );
}

function isEventCategory(value: string): value is EventCategory {
  return (EVENT_CATEGORIES as readonly string[]).includes(value);
}

function getOrganizerContactPhone(value: unknown) {
  if (
    typeof value !== "object" ||
    value === null ||
    !("data" in value) ||
    typeof value.data !== "object" ||
    value.data === null ||
    !("contactPhone" in value.data) ||
    (typeof value.data.contactPhone !== "string" &&
      value.data.contactPhone !== null)
  ) {
    throw new Error("The saved organizer phone response was invalid.");
  }

  return value.data.contactPhone?.trim() || null;
}

function createTicketFormValue(id: string): TicketFormValue {
  return {
    id,
    name: "",
    isPaid: false,
    priceNgn: "0",
    quantity: "",
    salesStartDate: "",
    salesEndDate: "",
    minPerOrder: "1",
    maxPerOrder: "10",
  };
}

function toTicketFormValue(
  ticket: CreateEventTicketDraft,
  index: number,
): TicketFormValue {
  return {
    id: `ticket-${index + 1}`,
    name: ticket.name,
    isPaid: ticket.priceNgn > 0,
    priceNgn: String(ticket.priceNgn),
    quantity: String(ticket.quantity),
    salesStartDate: ticket.salesStartDate ?? "",
    salesEndDate: ticket.salesEndDate ?? "",
    minPerOrder: String(ticket.minPerOrder),
    maxPerOrder: String(ticket.maxPerOrder),
  };
}

function parseSavedEvent(value: unknown): CreateEventDraft["savedEvent"] | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("data" in value) ||
    typeof value.data !== "object" ||
    value.data === null
  ) {
    return null;
  }

  const data = value.data;
  if (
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

  return "We could not update your event draft. Please try again.";
}

function validateTicketOptions(
  tickets: TicketFormValue[],
): CreateEventTicketDraft[] | null {
  const names = new Set<string>();
  const validatedTickets: CreateEventTicketDraft[] = [];

  for (const ticket of tickets) {
    const name = ticket.name.trim();
    const normalizedName = name.toLowerCase();
    const priceNgn = ticket.isPaid ? Number(ticket.priceNgn) : 0;
    const quantity = Number(ticket.quantity);
    const minPerOrder = Number(ticket.minPerOrder);
    const maxPerOrder = Number(ticket.maxPerOrder);

    if (
      name.length < 2 ||
      name.length > 120 ||
      names.has(normalizedName) ||
      !Number.isSafeInteger(priceNgn) ||
      priceNgn < 0 ||
      priceNgn > 2_147_483_647 ||
      (ticket.isPaid && priceNgn === 0) ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      quantity > 2_147_483_647 ||
      !Number.isSafeInteger(minPerOrder) ||
      minPerOrder < 1 ||
      minPerOrder > 2_147_483_647 ||
      !Number.isSafeInteger(maxPerOrder) ||
      maxPerOrder < minPerOrder ||
      maxPerOrder > 2_147_483_647 ||
      (ticket.salesStartDate && !isValidYolaDate(ticket.salesStartDate)) ||
      (ticket.salesEndDate && !isValidYolaDate(ticket.salesEndDate)) ||
      (ticket.salesStartDate &&
        ticket.salesEndDate &&
        ticket.salesEndDate < ticket.salesStartDate)
    ) {
      return null;
    }

    names.add(normalizedName);
    validatedTickets.push({
      name,
      priceNgn,
      quantity,
      salesStartDate: ticket.salesStartDate || null,
      salesEndDate: ticket.salesEndDate || null,
      minPerOrder,
      maxPerOrder,
    });
  }

  return validatedTickets.length ? validatedTickets : null;
}

function isValidYolaDate(value: string) {
  return parseYolaDateTime(value, "00:00") !== null;
}

function EventCategoryPicker({
  onChange,
  value,
}: {
  onChange: (value: EventCategory) => void;
  value: EventCategory;
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(
    EVENT_CATEGORIES.indexOf(value),
  );
  const pickerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !pickerRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    optionRefs.current[activeIndex]?.focus();
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [activeIndex, open]);

  function openAt(index: number) {
    const nextIndex = Math.max(0, Math.min(index, EVENT_CATEGORIES.length - 1));
    setActiveIndex(nextIndex);
    setOpen(true);
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      openAt(EVENT_CATEGORIES.indexOf(value) + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      openAt(EVENT_CATEGORIES.indexOf(value) - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openAt(EVENT_CATEGORIES.indexOf(value));
    }
  }

  function handleOptionKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => {
        const direction = event.key === "ArrowDown" ? 1 : -1;
        return (
          (current + direction + EVENT_CATEGORIES.length) %
          EVENT_CATEGORIES.length
        );
      });
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setActiveIndex(
        event.key === "Home" ? 0 : EVENT_CATEGORIES.length - 1,
      );
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    }
  }

  return (
    <div className="event-category-picker" ref={pickerRef}>
      <button
        aria-controls="event-category-options"
        aria-expanded={open}
        aria-haspopup="listbox"
        className="event-category-trigger"
        onClick={() => {
          if (open) {
            setOpen(false);
          } else {
            openAt(EVENT_CATEGORIES.indexOf(value));
          }
        }}
        onKeyDown={handleTriggerKeyDown}
        ref={triggerRef}
        type="button"
      >
        {value}
        <ChevronDown />
      </button>
      {open && (
        <div
          aria-label="Event category"
          className="event-category-options"
          id="event-category-options"
          onKeyDown={handleOptionKeyDown}
          role="listbox"
        >
          {EVENT_CATEGORIES.map((category, index) => (
            <button
              aria-selected={value === category}
              className="event-category-option"
              key={category}
              onClick={() => {
                onChange(category);
                setOpen(false);
                triggerRef.current?.focus();
              }}
              ref={(node) => {
                optionRefs.current[index] = node;
              }}
              role="option"
              tabIndex={activeIndex === index ? 0 : -1}
              type="button"
            >
              {category}
              {value === category && <span aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      )}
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
    isEventCategory(draft.category) &&
    typeof draft.contactEmail === "string" &&
    typeof draft.contactPhone === "string" &&
    typeof draft.startDate === "string" &&
    typeof draft.startTime === "string" &&
    typeof draft.endDate === "string" &&
    typeof draft.endTime === "string" &&
    typeof draft.venueName === "string" &&
    typeof draft.venueArea === "string" &&
    (!("ticketTypes" in draft) ||
      (Array.isArray(draft.ticketTypes) &&
        draft.ticketTypes.every(isCreateEventTicketDraft)))
  );
}

function parseYolaDateTime(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    return null;
  }

  const parsed = new Date(`${date}T${time}:00+01:00`);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Africa/Lagos",
  }).formatToParts(parsed);
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );

  return `${values.year}-${values.month}-${values.day}` === date &&
    `${values.hour}:${values.minute}` === time
    ? parsed
    : null;
}

function ChevronRight() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="m6 3 5 5-5 5" />
    </svg>
  );
}

function ChevronDown() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="m3.5 6 4.5 4.5L12.5 6" />
    </svg>
  );
}
