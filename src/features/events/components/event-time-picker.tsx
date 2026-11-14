"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

const hours = Array.from({ length: 12 }, (_, index) => index + 1);
const minutes = Array.from({ length: 60 }, (_, index) => index);
const periods = ["AM", "PM"] as const;

type Period = (typeof periods)[number];
type TimeParts = {
  hour: number;
  minute: number;
  period: Period;
};

type EventTimePickerProps = {
  allowClear?: boolean;
  id: string;
  label: string;
  onChange: (value: string) => void;
  value: string;
};

export function EventTimePicker({
  allowClear = false,
  id,
  label,
  onChange,
  value,
}: EventTimePickerProps) {
  const [open, setOpen] = useState(false);
  const [parts, setParts] = useState<TimeParts>({ hour: 9, minute: 0, period: "AM" });
  const pickerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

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
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  function openPicker() {
    setParts(parseTime(value) ?? { hour: 9, minute: 0, period: "AM" });
    setOpen(true);
  }

  function closePicker() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handlePopoverKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      closePicker();
    }
  }

  function commitTime() {
    onChange(toTimeValue(parts));
    closePicker();
  }

  return (
    <div className="event-time-picker" ref={pickerRef}>
      <span className="event-time-label" id={`${id}-label`}>
        {label}
      </span>
      <button
        aria-controls={`${id}-popover`}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-labelledby={`${id}-label ${id}-value`}
        className="event-time-trigger"
        id={id}
        onClick={() => (open ? closePicker() : openPicker())}
        ref={triggerRef}
        type="button"
      >
        <span id={`${id}-value`}>{value ? formatTime(value) : "Choose a time"}</span>
        <ClockIcon />
      </button>
      {allowClear && value && (
        <button
          aria-label={`Clear ${label.toLowerCase()}`}
          className="event-time-clear"
          onClick={() => onChange("")}
          type="button"
        >
          Clear
        </button>
      )}
      {open && (
        <div
          aria-label={`Choose ${label.toLowerCase()}`}
          className="event-time-popover"
          id={`${id}-popover`}
          onKeyDown={handlePopoverKeyDown}
          role="dialog"
        >
          <div className="event-time-popover-header">
            <span>Choose a time</span>
            <strong>{formatParts(parts)}</strong>
          </div>
          <div className="event-time-columns">
            <TimeOptionList
              label="Hour"
              onChange={(hour) => setParts((current) => ({ ...current, hour }))}
              options={hours}
              selected={parts.hour}
              valueLabel={(hour) => String(hour).padStart(2, "0")}
            />
            <TimeOptionList
              label="Minute"
              onChange={(minute) =>
                setParts((current) => ({ ...current, minute }))
              }
              options={minutes}
              selected={parts.minute}
              valueLabel={(minute) => String(minute).padStart(2, "0")}
            />
            <TimeOptionList
              label="Period"
              onChange={(period) => setParts((current) => ({ ...current, period }))}
              options={periods}
              selected={parts.period}
              valueLabel={(period) => period}
            />
          </div>
          <button
            className="button-primary event-time-confirm"
            onClick={commitTime}
            type="button"
          >
            Use this time
          </button>
        </div>
      )}
    </div>
  );
}

type TimeOptionListProps<T extends number | string> = {
  label: string;
  onChange: (value: T) => void;
  options: readonly T[];
  selected: T;
  valueLabel: (value: T) => string;
};

function TimeOptionList<T extends number | string>({
  label,
  onChange,
  options,
  selected,
  valueLabel,
}: TimeOptionListProps<T>) {
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleOptionKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let nextIndex: number;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      nextIndex = (index + 1) % options.length;
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      nextIndex = (index - 1 + options.length) % options.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = options.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    onChange(options[nextIndex]);
    optionRefs.current[nextIndex]?.focus();
  }

  return (
    <div aria-label={label} className="event-time-column" role="group">
      <span className="event-time-column-label">{label}</span>
      <div className="event-time-options">
        {options.map((option, index) => (
          <button
            aria-pressed={selected === option}
            className="event-time-option"
            key={option}
            onClick={() => onChange(option)}
            onKeyDown={(event) => handleOptionKeyDown(event, index)}
            ref={(node) => {
              optionRefs.current[index] = node;
            }}
            tabIndex={selected === option ? 0 : -1}
            type="button"
          >
            {valueLabel(option)}
          </button>
        ))}
      </div>
    </div>
  );
}

function parseTime(value: string): TimeParts | null {
  const [hour, minute] = value.split(":").map(Number);
  if (
    !Number.isInteger(hour) ||
    hour < 0 ||
    hour > 23 ||
    !Number.isInteger(minute) ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }

  return {
    hour: hour % 12 || 12,
    minute,
    period: hour >= 12 ? "PM" : "AM",
  };
}

function toTimeValue({ hour, minute, period }: TimeParts) {
  const hour24 = (hour % 12) + (period === "PM" ? 12 : 0);
  return `${String(hour24).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function formatTime(value: string) {
  const parts = parseTime(value);
  return parts ? formatParts(parts) : "Choose a time";
}

function formatParts({ hour, minute, period }: TimeParts) {
  return `${hour}:${String(minute).padStart(2, "0")} ${period}`;
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7v5l3.5 2" />
    </svg>
  );
}
