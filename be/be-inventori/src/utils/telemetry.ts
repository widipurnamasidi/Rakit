import { SpanStatusCode, trace } from "@opentelemetry/api";

function safeErrorMessage(message: string): string {
  return message
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, "mongodb://[REDACTED]")
    .replace(
      /\b(password|secret|token|authorization|cookie)\s*[:=]\s*[^,\s;]+/gi,
      "$1=[REDACTED]",
    )
    .slice(0, 500);
}

export function recordHttpFailure(
  statusCode: number,
  message: string,
  details?: unknown,
): void {
  const span = trace.getActiveSpan();
  if (!span) return;

  const safeMessage = safeErrorMessage(message);
  span.setAttribute("http.response.status_code", statusCode);
  span.setAttribute("app.error.message", safeMessage);
  if (details && typeof details === "object" && !Array.isArray(details)) {
    const safeDetails = Object.entries(details)
      .filter((entry): entry is [string, string] => typeof entry[1] === "string")
      .slice(0, 5)
      .map(([field, detail]) => `${field}: ${safeErrorMessage(detail)}`)
      .join("; ");
    if (safeDetails) span.setAttribute("app.error.details", safeDetails);
  }
  span.setStatus({ code: SpanStatusCode.ERROR, message: safeMessage });
}

export function recordException(error: unknown): void {
  const span = trace.getActiveSpan();
  if (!span) return;

  const name = error instanceof Error ? error.name : "UnknownError";
  const message = error instanceof Error ? error.message : String(error);
  const safeMessage = safeErrorMessage(message);

  span.setAttribute("error.type", name);
  span.setAttribute("error.message", safeMessage);
  span.setStatus({ code: SpanStatusCode.ERROR, message: safeMessage });
  span.addEvent("exception", {
    "exception.type": name,
    "exception.message": safeMessage,
  });
}
