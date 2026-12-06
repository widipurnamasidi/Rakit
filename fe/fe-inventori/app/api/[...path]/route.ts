const LOCAL_API_URL = "http://localhost:3000";
const HOP_BY_HOP_HEADERS = [
  "connection",
  "content-encoding",
  "content-length",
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
  const responseHeaders = new Headers(upstream.headers);
  for (const header of HOP_BY_HOP_HEADERS) responseHeaders.delete(header);

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export const GET = forwardToApi;
export const HEAD = forwardToApi;
export const POST = forwardToApi;
export const PUT = forwardToApi;
export const PATCH = forwardToApi;
export const DELETE = forwardToApi;
export const OPTIONS = forwardToApi;
