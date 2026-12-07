import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/[...path]/route";

beforeEach(() => {
  vi.restoreAllMocks();
  process.env.INVENTORY_API_URL = "https://backend.test";
});

describe("API route proxy", () => {
  it("uses the service binding and forwards API authorization and body", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ data: "ok" }), {
        headers: { "content-type": "application/json" },
      }),
    );
    const request = new Request(
      "https://frontend.test/api/auth/login?source=web",
      {
        method: "POST",
        headers: {
          authorization: "Bearer token",
          "content-type": "application/json",
          expect: "100-continue",
          origin: "https://frontend.test",
        },
        body: JSON.stringify({ email: "user@example.test" }),
      },
    );

    const response = await POST(request);
    const [url, init] = fetchSpy.mock.calls[0];
    const headers = new Headers(init?.headers);

    expect(String(url)).toBe(
      "https://backend.test/api/auth/login?source=web",
    );
    expect(headers.get("authorization")).toBe("Bearer token");
    expect(headers.has("expect")).toBe(false);
    expect(headers.has("origin")).toBe(false);
    expect(init?.body).toBeInstanceOf(ArrayBuffer);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ data: "ok" });
  });

  it("fails explicitly when the production service binding is missing", async () => {
    delete process.env.INVENTORY_API_URL;
    const request = new Request("https://frontend.test/api/auth/me", {
      method: "POST",
    });

    await expect(POST(request)).rejects.toThrow(
      "Missing Vercel service binding INVENTORY_API_URL",
    );
  });
});
