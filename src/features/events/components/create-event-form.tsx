"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { ButtonSpinner } from "@/components/button-spinner";
import { authClient } from "@/lib/auth/client";
import { normalizeNigerianPhoneNumber } from "@/features/events/contact-validation";
import { EVENT_CATEGORIES, type EventCategory } from "@/features/events/types";
import {
  formatEventDate,
  formatNaira,
  getYolaDateKey,
} from "@/features/events/date-utils";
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
  initialStep?: 1 | 2 | 3;
  closeHref?: string;
  onClose?: () => void;
};

export function CreateEventForm({
  draftId,
  initialDraft,
  initialStep = 1,
  closeHref,
  onClose,
}: CreateEventFormProps) {
  const router = useRouter();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const closeRequestedRef = useRef(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<1 | 2 | 3>(initialStep);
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
  const [isMultiDay, setIsMultiDay] = useState(
    Boolean(
      initialDraft?.endDate &&
        initialDraft.startDate &&
        initialDraft.endDate !== initialDraft.startDate,
    ),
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
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [contactAutofillNotice, setContactAutofillNotice] = useState<
    string | null
  >(null);
  const posterPreviewRef = useRef<string | null>(null);
  const contactEmail = details.contactEmail || session?.user?.email || "";
  const contactPhone = details.contactPhone || organizerPhone || "";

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
            "We could not load your saved organizer phone. Add a contact number in the preview step.",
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
        setIsMultiDay(
          Boolean(
            parsed.endDate &&
              parsed.startDate &&
              parsed.endDate !== parsed.startDate,
          ),
        );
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
    if (!posterPreview) {
      setErrorMessage("Add a cover image before continuing.");
      return;
    }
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

    if (isMultiDay && (!schedule.endDate || !schedule.endTime)) {
      setErrorMessage(
        "Choose an end date and time for an event that runs over more than one day.",
      );
      return false;
    }

    const endDate = isMultiDay ? schedule.endDate : schedule.startDate;
    const endsAt = schedule.endTime
      ? parseYolaDateTime(endDate, schedule.endTime)
      : null;
    if (
      (schedule.endTime && !endsAt) ||
      (endsAt && endsAt <= startsAt) ||
      (isMultiDay && schedule.endDate <= schedule.startDate)
    ) {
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

    const newDraftId = draftId ?? crypto.randomUUID();
    const draft: CreateEventDraft = {
      draftId: newDraftId,
      ...details,
      contactEmail,
      contactPhone:
        normalizeNigerianPhoneNumber(contactPhone) ?? contactPhone.trim(),
      ...schedule,
      endDate: isMultiDay
        ? schedule.endDate
        : schedule.endTime
          ? schedule.startDate
          : "",
      ticketTypes: validatedTickets,
      ...(initialDraft?.savedEvent
        ? { savedEvent: initialDraft.savedEvent }
        : {}),
    };
    setIsSaving(true);

    try {
      if (posterFile) {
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
  }

  function clearPoster() {
    if (posterPreviewRef.current) {
      URL.revokeObjectURL(posterPreviewRef.current);
      posterPreviewRef.current = null;
    }
    setPosterPreview(null);
    setPosterFile(null);
  }

  function closeEventCreator() {
    closeRequestedRef.current = true;
    onClose?.();
  }

  const previewTickets = ticketOptions.map((ticket) => ({
    isPaid: ticket.isPaid,
    priceNgn: Number(ticket.priceNgn) || 0,
  }));
  const previousStep = () => {
    setErrorMessage(null);
    changeStep(step === 3 ? 2 : 1);
  };

  return (
    <div className="event-creator">
      <EventCreatorChrome
        closeHref={onClose ? undefined : closeHref ?? "/"}
        closeLabel="Close event creator"
        backLabel="Back to previous step"
        onClose={onClose ? closeEventCreator : undefined}
        onBack={previousStep}
        statusLabel={draftId ? "Draft saved" : "Private draft"}
        step={step}
      />
      <div className="event-creator-content" ref={contentRef}>
        <div className="event-creator-workspace">
          <div className="event-creator-main">
            {step === 1 ? (
              <section
                className="event-creator-step event-creator-step-details"
                key="event-details"
              >
                <p className="section-kicker">The basics</p>
                <h1>Let’s start with the basics.</h1>
                <div className="event-creator-mobile-preview">
                  <EventLivePreviewCard
                    category={details.category}
                    endDate={schedule.endDate}
                    endTime={schedule.endTime}
                    interactive
                    onClearPoster={clearPoster}
                    onPosterChange={handlePosterChange}
                    posterPreview={posterPreview}
                    startDate={schedule.startDate}
                    startTime={schedule.startTime}
                    tickets={previewTickets}
                    title={details.title}
                    venueArea={schedule.venueArea}
                    venueName={schedule.venueName}
                  />
                </div>
                <form
                  className="event-creator-form"
                  id="event-details-form"
                  onSubmit={handleDetailsSubmit}
                >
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
                  {errorMessage && (
                    <p className="auth-error" role="alert">
                      {errorMessage}
                    </p>
                  )}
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
                <p className="section-kicker">When and where</p>
                <h1>Where and when?</h1>
                <form
                  className="event-creator-form event-schedule-form"
                  id="event-schedule-form"
                  onSubmit={handleScheduleSubmit}
                >
                  <div
                    className={`event-schedule-date-grid${isMultiDay ? " is-multi-day" : ""}`}
                  >
                    <div className="create-event-field">
                      <EventDatePicker
                        id="event-start-date"
                        label="Date"
                        minDate={today}
                        onChange={(startDate) =>
                          setSchedule((current) => ({
                            ...current,
                            startDate,
                            endDate:
                              !isMultiDay && current.endTime
                                ? startDate
                                : current.endDate,
                          }))
                        }
                        value={schedule.startDate}
                      />
                    </div>
                    {isMultiDay && (
                      <div className="create-event-field">
                        <EventDatePicker
                          id="event-end-date"
                          label="End date"
                          minDate={schedule.startDate || today}
                          onChange={(endDate) =>
                            setSchedule((current) => ({ ...current, endDate }))
                          }
                          value={schedule.endDate}
                        />
                      </div>
                    )}
                  </div>
                  <label className="event-multi-day-toggle">
                    <input
                      checked={isMultiDay}
                      onChange={(event) => {
                        const checked = event.currentTarget.checked;
                        setIsMultiDay(checked);
                        if (!checked) {
                          setSchedule((current) => ({
                            ...current,
                            endDate: current.endTime ? current.startDate : "",
                            endTime: "",
                          }));
                        } else {
                          setSchedule((current) => ({
                            ...current,
                            endDate: "",
                          }));
                        }
                      }}
                      type="checkbox"
                    />
                    <span>This event runs over more than one day</span>
                  </label>
                  <div className="event-schedule-time-grid">
                    <div className="create-event-field event-time-field">
                      <EventTimePicker
                        id="event-start-time"
                        label="Starts at"
                        onChange={(startTime) =>
                          setSchedule((current) => ({ ...current, startTime }))
                        }
                        value={schedule.startTime}
                      />
                    </div>
                    <div className="create-event-field event-time-field">
                      <EventTimePicker
                        id="event-end-time"
                        label={
                          isMultiDay ? "Ends at" : "Ends at (optional)"
                        }
                        allowClear={!isMultiDay}
                        onChange={(endTime) =>
                          setSchedule((current) => ({
                            ...current,
                            endTime,
                            endDate: isMultiDay
                              ? current.endDate
                              : endTime
                                ? current.startDate
                                : "",
                          }))
                        }
                        value={schedule.endTime}
                      />
                    </div>
                  </div>
                  <div className="event-schedule-venue-grid">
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
                        placeholder="e.g. Karewa"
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
                  </div>
                  {errorMessage && (
                    <p className="auth-error" role="alert">
                      {errorMessage}
                    </p>
                  )}
                  <div className="event-creator-actions">
                    <button
                      className="button-secondary"
                      onClick={previousStep}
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
                <form
                  className="event-creator-form"
                  id="event-tickets-form"
                  onSubmit={handleTicketSubmit}
                >
              <div className="event-ticket-list">
                {ticketOptions.map((ticket, index) => (
                  <fieldset
                    className={`event-ticket-card${ticket.isPaid ? " is-paid" : ""}`}
                    key={ticket.id}
                  >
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
                      </div>
                    </div>
                    <div className="event-ticket-order-grid">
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
                  onClick={previousStep}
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
          </div>
          <aside className="event-creator-live-preview">
            <p className="section-kicker">Live preview</p>
            <EventLivePreviewCard
              category={details.category}
              endDate={schedule.endDate}
              endTime={schedule.endTime}
              interactive={step === 1}
              onClearPoster={clearPoster}
              onPosterChange={handlePosterChange}
              posterPreview={posterPreview}
              startDate={schedule.startDate}
              startTime={schedule.startTime}
              tickets={previewTickets}
              title={details.title}
              venueArea={schedule.venueArea}
              venueName={schedule.venueName}
            />
            <p className="event-creator-preview-note">
              This is how your event will look on Hadu.
            </p>
            {contactAutofillNotice && (
              <p className="create-event-contact-notice" role="status">
                {contactAutofillNotice}
              </p>
            )}
          </aside>
        </div>
      </div>
      <div className="event-creator-mobile-actions">
        {step === 3 && isSaving ? (
          <button
            className="button-primary"
            disabled
            form="event-tickets-form"
            type="submit"
          >
            <ButtonSpinner label="Preparing event preview" />
          </button>
        ) : (
          <button
            className="button-primary"
            disabled={step === 3 && isSaving}
            form={
              step === 1
                ? "event-details-form"
                : step === 2
                  ? "event-schedule-form"
                  : "event-tickets-form"
            }
            type="submit"
          >
            {step === 3 ? "Preview your event" : "Continue"}
            <ChevronRight />
          </button>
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
  return (
    <div aria-label="Event category" className="event-category-picker" role="group">
      {EVENT_CATEGORIES.map((category) => (
        <button
          aria-pressed={value === category}
          className="event-category-option"
          key={category}
          onClick={() => onChange(category)}
          type="button"
        >
          {category}
        </button>
      ))}
    </div>
  );
}

type EventLivePreviewCardProps = {
  category: EventCategory;
  endDate: string;
  endTime: string;
  interactive: boolean;
  onClearPoster: () => void;
  onPosterChange: (event: ChangeEvent<HTMLInputElement>) => void;
  posterPreview: string | null;
  startDate: string;
  startTime: string;
  tickets: Array<{ isPaid: boolean; priceNgn: number }>;
  title: string;
  venueArea: string;
  venueName: string;
};

function EventLivePreviewCard({
  category,
  endDate,
  endTime,
  interactive,
  onClearPoster,
  onPosterChange,
  posterPreview,
  startDate,
  startTime,
  tickets,
  title,
  venueArea,
  venueName,
}: EventLivePreviewCardProps) {
  const startsAt = startDate
    ? parseYolaDateTime(startDate, startTime || "12:00")
    : null;
  const endsAt =
    endDate && endTime ? parseYolaDateTime(endDate, endTime) : null;
  const eventDate = startsAt
    ? formatEventDate(startsAt.toISOString())
    : "[Date]";
  const venue = [venueName || "[Venue]", venueArea]
    .filter(Boolean)
    .join(", ");
  const paidPrices = tickets
    .filter((ticket) => ticket.isPaid && ticket.priceNgn > 0)
    .map((ticket) => ticket.priceNgn);
  const priceLabel = paidPrices.length
    ? `From ${formatNaira(Math.min(...paidPrices))}`
    : "Free";

  const cover = (
    <>
      {posterPreview ? (
        <Image
          alt=""
          className="event-live-preview-image"
          fill
          sizes="(max-width: 760px) 100vw, 420px"
          src={posterPreview}
          unoptimized
        />
      ) : (
        <span className="event-live-preview-placeholder">
          {interactive ? (
            <>
              <ImageIcon />
              <strong>Add a cover image</strong>
              <span>
                <b>Required</b> · JPG, PNG or WebP, up to 4 MB
              </span>
            </>
          ) : (
            "[Cover image]"
          )}
        </span>
      )}
      {interactive && (
        <input
          accept="image/jpeg,image/png,image/webp"
          aria-label="Add a required event cover image"
          onChange={onPosterChange}
          type="file"
        />
      )}
    </>
  );

  return (
    <div
      aria-label={`${category} event preview`}
      className="event-live-preview-card"
    >
      {interactive ? (
        <label className="event-live-preview-cover is-editable">{cover}</label>
      ) : (
        <div className="event-live-preview-cover">{cover}</div>
      )}
      <div className="event-live-preview-details">
        <h2>{title || "Your event name"}</h2>
        <p>
          {eventDate}
          {endsAt && startsAt && getYolaDateKey(endsAt) !== getYolaDateKey(startsAt)
            ? ` – ${formatEventDate(endsAt.toISOString())}`
            : ""}
          {" · "}
          {venue}, Yola
        </p>
        <span className="event-live-preview-price">{priceLabel}</span>
      </div>
      {interactive && posterPreview && (
        <button
          className="event-poster-remove event-live-preview-remove"
          onClick={onClearPoster}
          type="button"
        >
          Remove image
        </button>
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

function ImageIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="4" width="17" height="16" rx="3" />
      <circle cx="9" cy="10" r="1.5" />
      <path d="m5 17 5-5 3 3 2-2 4 4" />
    </svg>
  );
}
