"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useCallback,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

export type DashboardNotification = {
  id: string;
  title: string;
  detail: string | null;
  href: string;
  date: string | null;
  requiresAction: boolean;
};

export function DashboardHeader({
  notifications,
  userId,
}: {
  notifications: DashboardNotification[];
  userId: string;
}) {
  const notificationsRef = useRef<HTMLDetailsElement>(null);
  const [filter, setFilter] = useState<NotificationFilter>("action");
  const readStateKey = `hadu:dashboard-notifications-read:${userId}`;
  const notificationIds = useMemo(
    () => new Set(notifications.map(({ id }) => id)),
    [notifications],
  );
  const subscribeToReadState = useCallback(
    (onStoreChange: () => void) =>
      subscribeToNotificationReadState(readStateKey, onStoreChange),
    [readStateKey],
  );
  const getReadStateSnapshot = useCallback(
    () => readNotificationStateSnapshot(readStateKey),
    [readStateKey],
  );
  const readStateSnapshot = useSyncExternalStore(
    subscribeToReadState,
    getReadStateSnapshot,
    () => "",
  );
  const readNotificationIds = useMemo(
    () => parseReadNotificationIds(readStateSnapshot, notificationIds),
    [notificationIds, readStateSnapshot],
  );
  const actionRequiredNotifications = notifications.filter(
    ({ requiresAction }) => requiresAction,
  );
  const otherNotifications = notifications.filter(
    ({ requiresAction }) => !requiresAction,
  );
  const visibleNotifications =
    filter === "action"
      ? actionRequiredNotifications
      : filter === "other"
        ? otherNotifications
        : notifications;
  const unreadCount = notifications.filter(
    ({ id }) => !readNotificationIds.has(id),
  ).length;

  function markAllAsRead() {
    try {
      window.localStorage.setItem(
        readStateKey,
        JSON.stringify([...notificationIds]),
      );
    } catch (error) {
      console.error("Could not save dashboard notification read state.", error);
      return;
    }

    window.dispatchEvent(
      new CustomEvent(NOTIFICATION_READ_STATE_EVENT, { detail: readStateKey }),
    );
  }

  return (
    <header className="dashboard-header-bar">
      <div className="dashboard-header-title">
        <span>Organizer workspace</span>
        <strong>Dashboard</strong>
      </div>
      <div className="dashboard-header-actions">
        <Link
          aria-label="Create an event"
          className="button-primary dashboard-create-event-button"
          href="/create-event"
        >
          <PlusIcon />
          <span className="dashboard-create-event-label">Create an event</span>
        </Link>
        <details
          className="dashboard-header-notifications"
          id="notifications"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              notificationsRef.current?.removeAttribute("open");
            }
          }}
          ref={notificationsRef}
        >
          <summary
            aria-label={
              unreadCount
                ? `Notifications, ${unreadCount} unread`
                : "Notifications"
            }
            title="Notifications"
          >
            <NotificationIcon />
            {unreadCount > 0 && (
              <span className="dashboard-header-notification-count">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </summary>
          <div className="dashboard-notification-popover">
            <div className="dashboard-notification-popover-heading">
              <Image
                alt="hadu."
                className="dashboard-notification-logo"
                height={1416}
                src="/hadu-brand-assets (1)/1-wordmark/hadu-wordmark-color-light.svg"
                width={3026}
              />
              <button
                className="dashboard-notification-mark-read"
                disabled={unreadCount === 0}
                onClick={markAllAsRead}
                type="button"
              >
                Mark all as read
              </button>
              <button
                aria-label="Close notifications"
                className="dashboard-notification-close"
                onClick={() => notificationsRef.current?.removeAttribute("open")}
                type="button"
              >
                <CloseIcon />
              </button>
            </div>
            <nav
              aria-label="Filter notifications"
              className="dashboard-notification-filters"
            >
              <button
                aria-pressed={filter === "action"}
                className={filter === "action" ? "is-active" : ""}
                onClick={() => setFilter("action")}
                type="button"
              >
                Action required
                <span>{actionRequiredNotifications.length}</span>
              </button>
              <button
                aria-pressed={filter === "all"}
                className={filter === "all" ? "is-active" : ""}
                onClick={() => setFilter("all")}
                type="button"
              >
                All updates
                <span>{notifications.length}</span>
              </button>
              <button
                aria-pressed={filter === "other"}
                className={filter === "other" ? "is-active" : ""}
                onClick={() => setFilter("other")}
                type="button"
              >
                Other
              </button>
            </nav>
            <div className="dashboard-notification-scroll">
              {visibleNotifications.length > 0 ? (
                <div className="dashboard-notification-list">
                  {visibleNotifications.map((notification) => {
                    const isRead = readNotificationIds.has(notification.id);
                    return (
                      <article
                        className={`dashboard-notification${isRead ? " is-read" : ""}`}
                        key={notification.id}
                      >
                        <span
                          aria-hidden="true"
                          className="dashboard-notification-mark"
                        >
                          !
                        </span>
                        <div className="dashboard-notification-content">
                          <div className="dashboard-notification-title">
                            <strong>{notification.title}</strong>
                            {!isRead && (
                              <span
                                aria-label="Unread"
                                className="dashboard-notification-unread"
                                role="img"
                              />
                            )}
                          </div>
                          {notification.detail && <p>{notification.detail}</p>}
                          {notification.date && (
                            <time dateTime={notification.date}>
                              Updated{" "}
                              {new Intl.DateTimeFormat("en-NG", {
                                dateStyle: "medium",
                                timeZone: "Africa/Lagos",
                              }).format(new Date(notification.date))}
                            </time>
                          )}
                        </div>
                        <Link
                          href={notification.href}
                          onClick={() =>
                            notificationsRef.current?.removeAttribute("open")
                          }
                        >
                          View
                        </Link>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="dashboard-notifications-empty">
                  {filter === "action"
                    ? "Nothing needs your attention right now."
                    : filter === "other"
                      ? "No other updates right now."
                      : "You’re all caught up."}
                </p>
              )}
            </div>
          </div>
        </details>
      </div>
    </header>
  );
}

type NotificationFilter = "action" | "all" | "other";

const NOTIFICATION_READ_STATE_EVENT = "hadu:notification-read-state-change";

function subscribeToNotificationReadState(
  storageKey: string,
  onStoreChange: () => void,
) {
  function handleStorageChange(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) {
      onStoreChange();
    }
  }

  function handleLocalChange(event: Event) {
    if (
      event instanceof CustomEvent &&
      event.detail === storageKey
    ) {
      onStoreChange();
    }
  }

  window.addEventListener("storage", handleStorageChange);
  window.addEventListener(NOTIFICATION_READ_STATE_EVENT, handleLocalChange);

  return () => {
    window.removeEventListener("storage", handleStorageChange);
    window.removeEventListener(NOTIFICATION_READ_STATE_EVENT, handleLocalChange);
  };
}

function readNotificationStateSnapshot(storageKey: string) {
  try {
    return window.localStorage.getItem(storageKey) ?? "";
  } catch (error) {
    console.error("Could not load dashboard notification read state.", error);
    return "";
  }
}

function parseReadNotificationIds(
  serialized: string,
  availableIds: Set<string>,
) {
  if (!serialized) {
    return new Set<string>();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch (error) {
    console.error("Could not load dashboard notification read state.", error);
    return new Set<string>();
  }

  if (!isStringArray(parsed)) {
    console.error("Saved dashboard notification read state is invalid.");
    return new Set<string>();
  }

  return new Set(parsed.filter((id) => availableIds.has(id)));
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function PlusIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M10 4v12M4 10h12" />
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

function NotificationIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M15.5 7.7a5.5 5.5 0 0 0-11 0c0 6.3-2 6.3-2 7.4h15c0-1.1-2-1.1-2-7.4ZM8 17.2h4" />
    </svg>
  );
}
