"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type EventDatePickerProps = {
  allowClear?: boolean;
  id: string;
  label: string;
  minDate: string;
  onChange: (value: string) => void;
  value: string;
};

export function EventDatePicker({
  allowClear = false,
  id,
  label,
  minDate,
  onChange,
  value,
}: EventDatePickerProps) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => startOfMonth(value || minDate));
  const [activeDate, setActiveDate] = useState(value || minDate);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const activeDateRef = useRef<HTMLButtonElement>(null);
  const monthLabel = new Intl.DateTimeFormat("en-NG", {
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  }).format(month);
  const formattedValue = value
    ? new Intl.DateTimeFormat("en-NG", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Africa/Lagos",
      }).format(dateFromKey(value))
    : "Choose a date";
  const dates = useMemo(() => getCalendarDates(month), [month]);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !wrapperRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      activeDateRef.current?.focus();
    }
  }, [activeDate, open, month]);

  function moveMonth(amount: number) {
    const nextMonth = new Date(
      month.getFullYear(),
      month.getMonth() + amount,
      1,
    );
    const firstDay = toDateKey(nextMonth);
    setActiveDate(firstDay < minDate ? minDate : firstDay);
    setMonth(nextMonth);
  }

  function handleCalendarKeyDown(
    event: KeyboardEvent<HTMLDivElement>,
  ) {
    const directions: Record<string, number> = {
      ArrowDown: 7,
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
    };
    const offset = directions[event.key];
    if (offset) {
      event.preventDefault();
      const current = dateFromKey(activeDate);
      current.setDate(current.getDate() + offset);
      const nextDate = toDateKey(current);
      if (nextDate < minDate) {
        return;
      }

      setActiveDate(nextDate);
      if (current.getMonth() !== month.getMonth()) {
        setMonth(startOfMonth(nextDate));
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      wrapperRef.current
        ?.querySelector<HTMLButtonElement>(".event-date-trigger")
        ?.focus();
    }
  }

  return (
    <div className="event-date-picker" ref={wrapperRef}>
      <span className="event-date-label" id={`${id}-label`}>
        {label}
      </span>
      <button
        aria-controls={`${id}-calendar`}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-labelledby={`${id}-label ${id}-value`}
        className="event-date-trigger"
        id={id}
        onClick={() => {
          if (open) {
            setOpen(false);
          } else {
            setMonth(startOfMonth(value || minDate));
            setActiveDate(value || minDate);
            setOpen(true);
          }
        }}
        type="button"
      >
        <span id={`${id}-value`}>{formattedValue}</span>
        <CalendarIcon />
      </button>
      {allowClear && value && (
        <button
          aria-label={`Clear ${label.toLowerCase()}`}
          className="event-date-clear"
          onClick={() => onChange("")}
          type="button"
        >
          Clear
        </button>
      )}
      {open && (
        <div
          aria-label={`Choose ${label.toLowerCase()}`}
          className="event-calendar-popover"
          id={`${id}-calendar`}
          onKeyDown={handleCalendarKeyDown}
          role="dialog"
        >
          <div className="event-calendar-header">
            <button
              aria-label="Previous month"
              className="event-calendar-month-button"
              disabled={
                month.getFullYear() === dateFromKey(minDate).getFullYear() &&
                month.getMonth() === dateFromKey(minDate).getMonth()
              }
              onClick={() => moveMonth(-1)}
              type="button"
            >
              <ChevronLeft />
            </button>
            <strong aria-live="polite">{monthLabel}</strong>
            <button
              aria-label="Next month"
              className="event-calendar-month-button"
              onClick={() => moveMonth(1)}
              type="button"
            >
              <ChevronRight />
            </button>
          </div>
          <div aria-label="Calendar dates" className="event-calendar-grid">
            {weekDays.map((day) => (
              <span className="event-calendar-weekday" key={day}>
                {day}
              </span>
            ))}
            {dates.map((date) => {
              const dateKey = toDateKey(date);
              const outsideMonth = date.getMonth() !== month.getMonth();
              const disabled = dateKey < minDate || outsideMonth;

              return (
                <button
                  aria-label={date.toLocaleDateString("en-NG", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                  aria-pressed={dateKey === value}
                  className={[
                    "event-calendar-day",
                    outsideMonth ? "is-outside-month" : "",
                    dateKey === value ? "is-selected" : "",
                    dateKey === minDate ? "is-today" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  disabled={disabled}
                  key={dateKey}
                  onClick={() => {
                    onChange(dateKey);
                    setOpen(false);
                  }}
                  ref={activeDate === dateKey ? activeDateRef : undefined}
                  tabIndex={activeDate === dateKey ? 0 : -1}
                  type="button"
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function getCalendarDates(month: Date) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const mondayFirstOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(
    firstDay.getFullYear(),
    firstDay.getMonth(),
    1 - mondayFirstOffset,
  );

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + index,
    );
    return date;
  });
}

function startOfMonth(dateKey: string) {
  const date = dateFromKey(dateKey);
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function dateFromKey(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

function toDateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="16" rx="2.5" />
      <path d="M7.5 3.5v3M16.5 3.5v3M4 9.5h16M8 13h3M8 16.5h3" />
    </svg>
  );
}

function ChevronLeft() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="m10 3-5 5 5 5" />
    </svg>
  );
}

function ChevronRight() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="m6 3 5 5-5 5" />
    </svg>
  );
}
