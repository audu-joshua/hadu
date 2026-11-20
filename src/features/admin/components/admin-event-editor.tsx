"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ButtonSpinner } from "@/components/button-spinner";
import { EVENT_CATEGORIES, type EventCategory } from "@/features/events/types";

type EditableTicket = {
  id?: string;
  name: string;
  priceNgn: number;
  quantity: number;
  salesStartDate: string | null;
  salesEndDate: string | null;
  minPerOrder: number;
  maxPerOrder: number;
  soldQuantity: number;
  reservedQuantity: number;
};

type AdminEventEditorProps = {
  event: {
    id: string;
    title: string;
    description: string;
    category: EventCategory;
    contactEmail: string | null;
    contactPhone: string | null;
    startDate: string;
    startTime: string;
    endDate: string;
    endTime: string;
    venueName: string;
    venueArea: string;
    status: string;
  };
  ticketTypes: EditableTicket[];
};

export function AdminEventEditor({
  event,
  ticketTypes,
}: AdminEventEditorProps) {
  const router = useRouter();
  const [values, setValues] = useState({
    title: event.title,
    aboutEvent: event.description,
    category: event.category,
    contactEmail: event.contactEmail ?? "",
    contactPhone: event.contactPhone ?? "",
    startDate: event.startDate,
    startTime: event.startTime,
    endDate: event.endDate,
    endTime: event.endTime,
    venueName: event.venueName,
    venueArea: event.venueArea,
  });
  const [tickets, setTickets] = useState(ticketTypes);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function updateField(
    field: keyof typeof values,
    value: string | EventCategory,
  ) {
    setValues((current) => ({ ...current, [field]: value }));
    setSaved(false);
  }

  function updateTicket(
    index: number,
    field: keyof EditableTicket,
    value: string | number | null,
  ) {
    setTickets((current) =>
      current.map((ticket, ticketIndex) =>
        ticketIndex === index ? { ...ticket, [field]: value } : ticket,
      ),
    );
    setSaved(false);
  }

  function addTicket() {
    setTickets((current) => [
      ...current,
      {
        name: "",
        priceNgn: 0,
        quantity: 1,
        salesStartDate: null,
        salesEndDate: null,
        minPerOrder: 1,
        maxPerOrder: 10,
        soldQuantity: 0,
        reservedQuantity: 0,
      },
    ]);
    setSaved(false);
  }

  function removeTicket(index: number) {
    setTickets((current) => current.filter((_, ticketIndex) => ticketIndex !== index));
    setSaved(false);
  }

  async function saveEvent(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    setIsSaving(true);
    setError(null);
    setSaved(false);
    try {
      const response = await fetch(
        `/api/v1/admin/events/${encodeURIComponent(event.id)}`,
        {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ...values,
            ticketTypes: tickets.map((ticket) => ({
              ...(ticket.id ? { id: ticket.id } : {}),
              name: ticket.name,
              priceNgn: ticket.priceNgn,
              quantity: ticket.quantity,
              salesStartDate: ticket.salesStartDate,
              salesEndDate: ticket.salesEndDate,
              minPerOrder: ticket.minPerOrder,
              maxPerOrder: ticket.maxPerOrder,
            })),
          }),
        },
      );
      const result: unknown = await response.json();
      if (!response.ok) {
        setError(getApiErrorMessage(result));
        return;
      }

      setSaved(true);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The event could not be updated.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form className="admin-event-editor" onSubmit={saveEvent}>
      <section className="admin-event-editor-section">
        <div className="admin-event-editor-heading">
          <div>
            <p className="section-kicker">Event details</p>
            <h2>Listing information</h2>
          </div>
          <span className={`admin-event-status is-${event.status}`}>
            {event.status.replaceAll("_", " ")}
          </span>
        </div>
        <label>
          Event name
          <input
            maxLength={180}
            minLength={2}
            onChange={(change) => updateField("title", change.target.value)}
            required
            value={values.title}
          />
        </label>
        <label>
          Description
          <textarea
            maxLength={5000}
            minLength={10}
            onChange={(change) =>
              updateField("aboutEvent", change.target.value)
            }
            required
            rows={7}
            value={values.aboutEvent}
          />
        </label>
        <label>
          Category
          <select
            onChange={(change) =>
              updateField("category", change.target.value as EventCategory)
            }
            value={values.category}
          >
            {EVENT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
        <div className="admin-event-editor-grid">
          <label>
            Contact email
            <input
              autoComplete="email"
              maxLength={254}
              onChange={(change) =>
                updateField("contactEmail", change.target.value)
              }
              type="email"
              value={values.contactEmail}
            />
          </label>
          <label>
            Contact phone
            <input
              autoComplete="tel"
              onChange={(change) =>
                updateField("contactPhone", change.target.value)
              }
              type="tel"
              value={values.contactPhone}
            />
          </label>
        </div>
      </section>

      <section className="admin-event-editor-section">
        <div className="admin-event-editor-heading">
          <div>
            <p className="section-kicker">Schedule and venue</p>
            <h2>Where and when</h2>
          </div>
        </div>
        <div className="admin-event-editor-grid">
          <label>
            Start date
            <input
              onChange={(change) =>
                updateField("startDate", change.target.value)
              }
              required
              type="date"
              value={values.startDate}
            />
          </label>
          <label>
            Start time
            <input
              onChange={(change) =>
                updateField("startTime", change.target.value)
              }
              required
              type="time"
              value={values.startTime}
            />
          </label>
          <label>
            End date <span>(optional)</span>
            <input
              onChange={(change) => updateField("endDate", change.target.value)}
              type="date"
              value={values.endDate}
            />
          </label>
          <label>
            End time <span>(optional)</span>
            <input
              onChange={(change) => updateField("endTime", change.target.value)}
              type="time"
              value={values.endTime}
            />
          </label>
          <label>
            Venue name
            <input
              maxLength={180}
              minLength={2}
              onChange={(change) =>
                updateField("venueName", change.target.value)
              }
              required
              value={values.venueName}
            />
          </label>
          <label>
            Area
            <input
              maxLength={120}
              minLength={2}
              onChange={(change) =>
                updateField("venueArea", change.target.value)
              }
              required
              value={values.venueArea}
            />
          </label>
        </div>
      </section>

      <section className="admin-event-editor-section">
        <div className="admin-event-editor-heading">
          <div>
            <p className="section-kicker">Inventory and limits</p>
            <h2>Ticket types</h2>
          </div>
          <button
            className="button-secondary"
            onClick={addTicket}
            type="button"
          >
            Add ticket type
          </button>
        </div>
        <p className="admin-event-editor-note">
          Sold and reserved quantities are protected. Ticket types used by
          existing orders cannot be removed.
        </p>
        <div className="admin-event-editor-tickets">
          {tickets.map((ticket, index) => (
            <fieldset className="admin-event-editor-ticket" key={ticket.id ?? `new-${index}`}>
              <legend>
                {ticket.name.trim() || `Ticket type ${index + 1}`}
                {ticket.id &&
                  ` · ${ticket.soldQuantity} sold / ${ticket.reservedQuantity} reserved`}
              </legend>
              <div className="admin-event-editor-grid">
                <label>
                  Ticket name
                  <input
                    maxLength={120}
                    minLength={2}
                    onChange={(change) =>
                      updateTicket(index, "name", change.target.value)
                    }
                    required
                    value={ticket.name}
                  />
                </label>
                <label>
                  Price (NGN)
                  <input
                    min={0}
                    onChange={(change) =>
                      updateTicket(index, "priceNgn", Number(change.target.value))
                    }
                    required
                    type="number"
                    value={ticket.priceNgn}
                  />
                </label>
                <label>
                  Capacity
                  <input
                    min={ticket.soldQuantity + ticket.reservedQuantity}
                    onChange={(change) =>
                      updateTicket(index, "quantity", Number(change.target.value))
                    }
                    required
                    type="number"
                    value={ticket.quantity}
                  />
                </label>
                <label>
                  Minimum per order
                  <input
                    min={1}
                    onChange={(change) =>
                      updateTicket(index, "minPerOrder", Number(change.target.value))
                    }
                    required
                    type="number"
                    value={ticket.minPerOrder}
                  />
                </label>
                <label>
                  Maximum per order
                  <input
                    min={ticket.minPerOrder}
                    onChange={(change) =>
                      updateTicket(index, "maxPerOrder", Number(change.target.value))
                    }
                    required
                    type="number"
                    value={ticket.maxPerOrder}
                  />
                </label>
                <label>
                  Sales start <span>(optional)</span>
                  <input
                    onChange={(change) =>
                      updateTicket(
                        index,
                        "salesStartDate",
                        change.target.value || null,
                      )
                    }
                    type="date"
                    value={ticket.salesStartDate ?? ""}
                  />
                </label>
                <label>
                  Sales end <span>(optional)</span>
                  <input
                    onChange={(change) =>
                      updateTicket(
                        index,
                        "salesEndDate",
                        change.target.value || null,
                      )
                    }
                    type="date"
                    value={ticket.salesEndDate ?? ""}
                  />
                </label>
              </div>
              {tickets.length > 1 && (
                <button
                  className="admin-event-delete-button"
                  onClick={() => removeTicket(index)}
                  type="button"
                >
                  Remove ticket type
                </button>
              )}
            </fieldset>
          ))}
        </div>
      </section>

      <div className="admin-event-editor-footer">
        <p className="admin-event-editor-note">
          {event.status === "published"
            ? "Changes to this published event take effect immediately. The current poster image is unchanged."
            : "Saving preserves this event's current status. The current poster image is unchanged."}
        </p>
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        {saved && (
          <p className="admin-event-editor-success" role="status">
            Event details saved.
          </p>
        )}
        <button className="button-primary" disabled={isSaving} type="submit">
          {isSaving ? (
            <ButtonSpinner label="Saving event" />
          ) : (
            "Save event"
          )}
        </button>
      </div>
    </form>
  );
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

  return "The event could not be updated.";
}
