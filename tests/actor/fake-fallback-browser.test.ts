import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

import {
  FakeActorSession,
  type FakeActorConnectFailure,
} from "@/lib/actor/fake-session";

describe("zero-network browser fallback hooks", () => {
  it.each([
    ["rt-secret", "/api/rt-secret returned HTTP 503"],
    ["microphone-permission", "microphone permission was denied"],
  ] satisfies Array<[FakeActorConnectFailure, string]>)(
    "simulates %s without creating an Actor network transport",
    async (connectFailure, expectedReason) => {
      const onFallback = vi.fn();
      const onStateChange = vi.fn();
      const actor = new FakeActorSession(
        { onFallback, onStateChange },
        { connectFailure },
      );

      await expect(actor.connect()).resolves.toBe(false);

      expect(actor.networkCalls).toBe(0);
      expect(actor.connectFailure).toBe(connectFailure);
      expect(actor.getState()).toBe("fallback");
      expect(onFallback).toHaveBeenCalledOnce();
      expect(onFallback).toHaveBeenCalledWith(
        expect.stringContaining(expectedReason),
      );
      expect(onStateChange.mock.calls.map(([state]) => state)).toEqual([
        "connecting",
        "fallback",
      ]);
    },
  );

  it("wires both development-only query modes to the honest fallback UI", () => {
    const page = readFileSync(
      "app/(classroom)/classroom/page.tsx",
      "utf8",
    );
    const classroom = readFileSync(
      "app/(classroom)/ClassroomBoard.tsx",
      "utf8",
    );
    const learnerCopy = readFileSync(
      "lib/i18n/learner-copy.ts",
      "utf8",
    );

    expect(page).toContain('params.fallback === "rt-secret"');
    expect(page).toContain('params.fallback === "microphone-permission"');
    expect(page).toContain("testTransport && params.fallback");
    expect(classroom).toContain('data-testid="voice-fallback-notice"');
    expect(classroom).toContain('data-testid="channel-continuity"');
    expect(classroom).toContain(
      "learnerCopy(realtimeLanguage).voiceFallbackContinuation",
    );
    expect(learnerCopy).toContain(
      "Continuing this same class by keyboard through the text Director",
    );
    expect(classroom).toContain("Retry voice");
    expect(classroom).toContain("Retry voice connection");
  });
});
