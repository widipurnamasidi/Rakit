import { SpanStatusCode, trace } from "@opentelemetry/api";

const LOCAL_API_URL = "http://localhost:3000";
const tracer = trace.getTracer("rakit-fe-api-proxy");
const HOP_BY_HOP_HEADERS = [
  "connection",
  "content-encoding",
  "content-length",
  "expect",
  "keep-alive",
  "transfer-encoding",
];
const REQUEST_HEADERS_TO_REMOVE = [
  ...HOP_BY_HOP_HEADERS,
  "accept-encoding",
  "cookie",
  "host",
  "origin",
];

async function forwardToApi(request: Request): Promise<Response> {
  return tracer.startActiveSpan("inventory.api.proxy", async (span) => {
    span.setAttribute("http.request.method", request.method);
    span.setAttribute("http.route", "/api/*");

    try {
      const baseUrl =
        process.env.INVENTORY_API_URL ||
        (process.env.NODE_ENV === "development" ? LOCAL_API_URL : "");

      if (!baseUrl) {
        throw new Error("Missing Vercel service binding INVENTORY_API_URL");
      }

      const incomingUrl = new URL(request.url);
      const targetUrl = new URL(
        `${incomingUrl.pathname}${incomingUrl.search}`,
        baseUrl,
      );
      const headers = new Headers(request.headers);
      for (const header of REQUEST_HEADERS_TO_REMOVE) headers.delete(header);
      const spanContext = span.spanContext();
      headers.set(
        "traceparent",
        `00-${spanContext.traceId}-${spanContext.spanId}-${spanContext.traceFlags
          .toString(16)
          .padStart(2, "0")}`,
      );
      const traceState = spanContext.traceState?.serialize();
      if (traceState) headers.set("tracestate", traceState);

      const init: RequestInit = {
        method: request.method,
        headers,
        cache: "no-store",
        redirect: "manual",
      };
      if (request.method !== "GET" && request.method !== "HEAD") {
        init.body = await request.arrayBuffer();
      }

      const upstream = await fetch(targetUrl, init);
      span.setAttribute("http.response.status_code", upstream.status);
      if (upstream.status >= 400) {
        const message = `Upstream API returned HTTP ${upstream.status}`;
        span.setAttribute("app.error.message", message);
        span.setStatus({
          code: SpanStatusCode.ERROR,
          message,
        });
      }

      const responseHeaders = new Headers(upstream.headers);
      for (const header of HOP_BY_HOP_HEADERS) responseHeaders.delete(header);

      return new Response(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: responseHeaders,
      });
    } catch (error) {
      span.setAttribute(
        "error.type",
        error instanceof Error ? error.name : "unknown",
      );
      span.setStatus({ code: SpanStatusCode.ERROR });
      throw error;
    } finally {
      span.end();
    }
  });
}

export const GET = forwardToApi;
export const HEAD = forwardToApi;
export const POST = forwardToApi;
export const PUT = forwardToApi;
export const PATCH = forwardToApi;
export const DELETE = forwardToApi;
export const OPTIONS = forwardToApi;
