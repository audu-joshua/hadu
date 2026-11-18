"use client";

export function TeamEventSelect({
  eventId,
  events,
}: {
  eventId: string;
  events: Array<{ id: string; title: string }>;
}) {
  return (
    <form className="team-event-select" method="get">
      <label htmlFor="team-event">Event</label>
      <div className="custom-select">
        <select
          id="team-event"
          name="eventId"
          defaultValue={eventId}
          onChange={(event) => event.currentTarget.form?.requestSubmit()}
        >
          {events.map((event) => (
            <option key={event.id} value={event.id}>
              {event.title}
            </option>
          ))}
        </select>
      </div>
    </form>
  );
}
