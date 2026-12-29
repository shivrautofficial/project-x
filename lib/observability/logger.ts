import { randomUUID } from "node:crypto";
import * as Sentry from "@sentry/nextjs";

type LogLevel = "info" | "warn" | "error";
type SafeLogFields = {
  route?: string;
  code?: string;
  status?: number;
  operation?: string;
  durationMs?: number;
};

const SAFE_FIELD_NAMES = new Set([
  "route",
  "code",
  "status",
  "operation",
  "durationMs",
]);

export function getCorrelationId(request?: Request): string {
  const vercelId = request?.headers.get("x-vercel-id");
  if (vercelId && /^[a-zA-Z0-9._:-]{1,128}$/.test(vercelId)) return vercelId;

  const requestId = request?.headers.get("x-request-id");
  if (requestId && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(requestId)) return requestId;

  return randomUUID();
}

export function logEvent(
  level: LogLevel,
  event: string,
  request?: Request,
  fields: SafeLogFields = {}
): void {
  const safeFields = Object.fromEntries(
    Object.entries(fields).filter(
      ([key, value]) => SAFE_FIELD_NAMES.has(key) && value !== undefined
    )
  );
  const record = {
    timestamp: new Date().toISOString(),
    level,
    event: /^[a-z0-9._-]{1,80}$/.test(event) ? event : "app.event",
    correlationId: getCorrelationId(request),
    ...safeFields,
  };
  const output = JSON.stringify(record);

  if (level === "error") console.error(output);
  else if (level === "warn") console.warn(output);
  else console.info(output);
}

export function reportException(
  error: unknown,
  event: string,
  request: Request,
  fields: SafeLogFields = {}
): void {
  const correlationId = getCorrelationId(request);
  logEvent("error", event, request, fields);

  Sentry.withScope((scope) => {
    scope.setTag("event", event);
    scope.setTag("correlation_id", correlationId);
    if (fields.route) scope.setTag("route", fields.route);
    if (fields.code) scope.setTag("error_code", fields.code);
    Sentry.captureException(error);
  });
}
