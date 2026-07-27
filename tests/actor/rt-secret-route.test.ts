import { afterEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/rt-secret/route";

const originalKey = process.env.OPENAI_API_KEY;

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = originalKey;
});

describe("POST /api/rt-secret", () => {
  it("performs a stateless GA client-secret exchange without exposing the API key", async () => {
    process.env.OPENAI_API_KEY = "server-only-secret";
    const upstream = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.headers).toMatchObject({
        Authorization: "Bearer server-only-secret",
        "Content-Type": "application/json",
      });
      expect(JSON.parse(String(init?.body))).toEqual({
        session: { type: "realtime", model: "gpt-realtime" },
      });
      return jsonResponse({ value: "ephemeral-token", expires_at: 1234 });
    });
    vi.stubGlobal("fetch", upstream);

    const first = await POST();
    const second = await POST();
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({
      value: "ephemeral-token",
      model: "gpt-realtime",
      expiresAt: 1234,
    });
    expect(second.status).toBe(200);
    expect(upstream).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(await second.json())).not.toContain(
      "server-only-secret",
    );
  });
});

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
