import { NextResponse } from "next/server";

export const runtime = "nodejs";

const REALTIME_MODEL = "gpt-realtime";

export async function POST() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "OPENAI_API_KEY is not configured" },
      { status: 503 },
    );
  }

  let response: Response;
  try {
    response = await fetch(
      "https://api.openai.com/v1/realtime/client_secrets",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          session: {
            type: "realtime",
            model: REALTIME_MODEL,
          },
        }),
        cache: "no-store",
      },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: "Realtime client-secret request failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 502 },
    );
  }

  const text = await response.text();
  let payload: unknown;
  try {
    payload = JSON.parse(text) as unknown;
  } catch {
    return NextResponse.json(
      {
        error: "Realtime client-secret endpoint returned non-JSON",
        detail: text.slice(0, 240),
      },
      { status: 502 },
    );
  }

  if (!response.ok) {
    return NextResponse.json(
      { error: "Realtime client-secret request failed", detail: payload },
      { status: response.status },
    );
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    !("value" in payload) ||
    typeof payload.value !== "string"
  ) {
    return NextResponse.json(
      { error: "Realtime client-secret response did not contain a token" },
      { status: 502 },
    );
  }

  const expiresAt =
    "expires_at" in payload && typeof payload.expires_at === "number"
      ? payload.expires_at
      : undefined;
  return NextResponse.json({
    value: payload.value,
    model: REALTIME_MODEL,
    ...(expiresAt ? { expiresAt } : {}),
  });
}
