import type { Event } from "@sentry/nextjs";

const SAFE_TAGS = new Set([
  "environment",
  "event",
  "route",
  "error_code",
  "correlation_id",
]);

export function scrubSentryEvent<T extends Event>(event: T): T {
  event.request = undefined;
  event.user = undefined;
  event.extra = undefined;
  event.contexts = undefined;
  event.breadcrumbs = [];
  event.message = undefined;
  event.logentry = undefined;
  event.transaction = undefined;

  if (event.exception?.values) {
    for (const exception of event.exception.values) {
      exception.value = "[redacted]";
    }
  }

  if (event.tags) {
    event.tags = Object.fromEntries(
      Object.entries(event.tags).filter(([key]) => SAFE_TAGS.has(key))
    );
  }

  return event;
}
