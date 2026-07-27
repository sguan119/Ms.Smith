import { describe, expect, it, vi } from "vitest";

import lessonPackJson from "@/content/lessons/ml-optimization.lesson-pack.json";
import {
  ActorSession,
  REALTIME_CALLS_URL,
  buildRealtimeSessionUpdate,
  normalizeTranscript,
  transcriptsEquivalent,
  type CaptionUpdate,
} from "@/lib/actor/session";
import { openAiActorTools } from "@/lib/actor/tools";
import { lessonPackSchema } from "@/lib/lesson/types";

const pack = lessonPackSchema.parse(lessonPackJson);

class FakeDataChannel {
  readyState: RTCDataChannelState = "open";
  sent: Record<string, unknown>[] = [];
  onopen: ((this: RTCDataChannel, ev: Event) => unknown) | null = null;
  onmessage: ((this: RTCDataChannel, ev: MessageEvent) => unknown) | null = null;
  onerror: ((this: RTCDataChannel, ev: Event) => unknown) | null = null;
  onclose: ((this: RTCDataChannel, ev: Event) => unknown) | null = null;

  send(value: string) {
    this.sent.push(JSON.parse(value) as Record<string, unknown>);
  }

  close() {
    this.readyState = "closed";
  }

  emit(event: Record<string, unknown>) {
    this.onmessage?.call(
      this as unknown as RTCDataChannel,
      { data: JSON.stringify(event) } as MessageEvent,
    );
  }
}

class FakePeer {
  connectionState: RTCPeerConnectionState = "new";
  ontrack: ((this: RTCPeerConnection, ev: RTCTrackEvent) => unknown) | null =
    null;
  onconnectionstatechange:
    | ((this: RTCPeerConnection, ev: Event) => unknown)
    | null = null;
  readonly channel = new FakeDataChannel();
  localDescription: RTCSessionDescription | null = null;
  remoteDescription: RTCSessionDescription | null = null;
  addedTracks = 0;

  createDataChannel() {
    return this.channel as unknown as RTCDataChannel;
  }

  addTrack() {
    this.addedTracks += 1;
    return {} as RTCRtpSender;
  }

  async createOffer() {
    return { type: "offer" as const, sdp: "offer-sdp" };
  }

  async setLocalDescription(description: RTCSessionDescriptionInit) {
    this.localDescription = description as RTCSessionDescription;
  }

  async setRemoteDescription(description: RTCSessionDescriptionInit) {
    this.remoteDescription = description as RTCSessionDescription;
    this.connectionState = "connected";
  }

  close() {
    this.connectionState = "closed";
  }

  fail() {
    this.connectionState = "failed";
    this.onconnectionstatechange?.call(
      this as unknown as RTCPeerConnection,
      new Event("connectionstatechange"),
    );
  }
}

function stream() {
  const stop = vi.fn();
  return {
    stream: {
      getTracks: () => [{ stop }] as unknown as MediaStreamTrack[],
    } as MediaStream,
    stop,
  };
}

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function connectedHarness(options?: {
  fetchImpl?: typeof fetch;
  captions?: CaptionUpdate[];
  onActorTool?: (name: string, arguments_: unknown) => {
    ok: boolean;
    error?: string;
  };
  onFallback?: (reason: string) => void;
}) {
  const peer = new FakePeer();
  const media = stream();
  const fetchImpl =
    options?.fetchImpl ??
    (vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === "/api/rt-secret") {
        return jsonResponse({ value: "token", model: "gpt-realtime" });
      }
      return new Response("answer-sdp", { status: 200 });
    }) as unknown as typeof fetch);
  const actor = new ActorSession({
    brief: pack.brief,
    callbacks: {
      onCaption: (caption) => options?.captions?.push(caption),
      onActorTool: options?.onActorTool,
      onFallback: options?.onFallback,
    },
    dependencies: {
      fetch: fetchImpl,
      createPeerConnection: () =>
        peer as unknown as RTCPeerConnection,
      getUserMedia: async () => media.stream,
      wait: async () => undefined,
    },
  });
  return { actor, peer, channel: peer.channel, media, fetchImpl };
}

describe("Actor Realtime GA session", () => {
  it("ports the fresh one-time-token SDP retry fix", async () => {
    const authorizations: string[] = [];
    let token = 0;
    let calls = 0;
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === "/api/rt-secret") {
        token += 1;
        return jsonResponse({
          value: `one-time-${token}`,
          model: "gpt-realtime",
        });
      }
      expect(String(input)).toBe(REALTIME_CALLS_URL);
      authorizations.push(
        (init?.headers as Record<string, string>).Authorization,
      );
      calls += 1;
      return calls === 1
        ? new Response("rate limited", { status: 429 })
        : new Response("answer-sdp", { status: 200 });
    }) as unknown as typeof fetch;
    const { actor, peer } = connectedHarness({ fetchImpl });

    await expect(actor.connect()).resolves.toBe(true);
    expect(authorizations).toEqual([
      "Bearer one-time-1",
      "Bearer one-time-2",
    ]);
    expect(peer.remoteDescription).toMatchObject({
      type: "answer",
      sdp: "answer-sdp",
    });
  });

  it("ports the tool-call versus active-response race fix", async () => {
    const onActorTool = vi.fn(() => ({ ok: true }));
    const { actor, channel } = connectedHarness({ onActorTool });
    await actor.connect();
    channel.sent.length = 0;

    channel.emit({ type: "response.created", response: { id: "response-1" } });
    channel.emit({
      type: "response.output_item.added",
      item: {
        type: "function_call",
        call_id: "call-1",
        name: "board_clear_highlight",
      },
    });
    channel.emit({
      type: "response.function_call_arguments.done",
      call_id: "call-1",
      arguments: "{}",
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(
      channel.sent.filter((event) => event.type === "response.create"),
    ).toHaveLength(0);

    channel.emit({
      type: "response.done",
      response: { id: "response-1" },
    });
    await Promise.resolve();
    expect(
      channel.sent.filter((event) => event.type === "response.create"),
    ).toHaveLength(1);
  });

  it("ports transcript-equivalence handling without duplicate final captions", async () => {
    const captions: CaptionUpdate[] = [];
    const { actor, channel } = connectedHarness({ captions });
    await actor.connect();

    expect(normalizeTranscript("负 2 点 22")).toBe("负222");
    expect(transcriptsEquivalent("负 2.22！", "负2点22")).toBe(true);
    channel.emit({
      type: "response.output_audio_transcript.delta",
      item_id: "item-1",
      content_index: 0,
      delta: "负 2.22",
    });
    channel.emit({
      type: "response.output_audio_transcript.done",
      item_id: "item-1",
      content_index: 0,
      transcript: "负 2.22！",
    });
    channel.emit({
      type: "response.output_audio_transcript.done",
      item_id: "item-1",
      content_index: 0,
      transcript: "负2点22",
    });

    expect(captions.filter((caption) => caption.final)).toEqual([
      { speaker: "actor", text: "负 2.22！", final: true },
    ]);
  });

  it("uses GA session.update, server_vad, transcription, echo cancellation, and exactly five Actor tools", async () => {
    const constraints: MediaStreamConstraints[] = [];
    const peer = new FakePeer();
    const media = stream();
    const actor = new ActorSession({
      brief: pack.brief,
      dependencies: {
        fetch: vi.fn(async (input: RequestInfo | URL) =>
          String(input) === "/api/rt-secret"
            ? jsonResponse({ value: "token", model: "gpt-realtime" })
            : new Response("answer-sdp"),
        ) as unknown as typeof fetch,
        createPeerConnection: () =>
          peer as unknown as RTCPeerConnection,
        getUserMedia: async (value) => {
          constraints.push(value);
          return media.stream;
        },
      },
    });

    await actor.connect();
    expect(constraints).toEqual([{ audio: { echoCancellation: true } }]);
    const update = peer.channel.sent.find(
      (event) => event.type === "session.update",
    ) as ReturnType<typeof buildRealtimeSessionUpdate>;
    expect(update.session.type).toBe("realtime");
    expect(update.session.audio.input.turn_detection).toMatchObject({
      type: "server_vad",
      create_response: true,
      interrupt_response: true,
    });
    expect(update.session.audio.input.transcription).toBeDefined();
    expect(update.session.instructions).toContain(pack.brief.coreIdea);
    expect(openAiActorTools.map((tool) => tool.name)).toEqual([
      "board_highlight",
      "board_clear_highlight",
      "bench_read",
      "expand",
      "collapse",
    ]);
    expect(peer.channel.sent.filter((event) => event.type === "session.update")).toHaveLength(1);
  });

  it("keeps keyboard and verbatim Director injection in one Realtime session", async () => {
    const { actor, channel, fetchImpl } = connectedHarness();
    await actor.connect();
    channel.sent.length = 0;

    expect(actor.sendKeyboardText("small learning rates are always safe")).toBe(
      true,
    );
    expect(
      actor.injectConclusion(
        "Stable does not mean useful; the canyon exposes the difference.",
      ),
    ).toBe(true);

    const items = channel.sent.filter(
      (event) => event.type === "conversation.item.create",
    );
    expect(items).toHaveLength(2);
    expect(JSON.stringify(items[0])).toContain(
      "small learning rates are always safe",
    );
    expect(JSON.stringify(items[1])).toContain(
      "DIRECTOR_CONCLUSION_VERBATIM",
    );
    expect(JSON.stringify(items[1])).toContain(
      "Stable does not mean useful; the canyon exposes the difference.",
    );
    expect(
      vi.mocked(fetchImpl).mock.calls.filter(
        ([input]) => String(input) === "/api/rt-secret",
      ),
    ).toHaveLength(1);
  });

  it("forwards an over-privileged Actor command to the Stage Manager as a logged no-op", async () => {
    const onActorTool = vi.fn(() => ({
      ok: false,
      error: "Stage Manager rejected the call",
    }));
    const { actor, channel } = connectedHarness({ onActorTool });
    await actor.connect();
    channel.emit({ type: "response.created", response: { id: "response-1" } });
    channel.emit({
      type: "response.output_item.added",
      item: {
        type: "function_call",
        call_id: "call-illegal",
        name: "bench_preset",
      },
    });
    channel.emit({
      type: "response.function_call_arguments.done",
      call_id: "call-illegal",
      arguments:
        '{"benchId":"quadratic-optimizer","presetId":"same-eta-canyon"}',
    });
    await Promise.resolve();
    await Promise.resolve();

    expect(onActorTool).toHaveBeenCalledWith("bench_preset", {
      benchId: "quadratic-optimizer",
      presetId: "same-eta-canyon",
    });
    expect(JSON.stringify(channel.sent)).toContain(
      "Stage Manager rejected the call",
    );
  });

  it("degrades once on a deliberate mid-session connection cut", async () => {
    const fallback = vi.fn();
    const { actor, peer, media } = connectedHarness({
      onFallback: fallback,
    });
    await actor.connect();
    peer.fail();
    peer.fail();

    expect(actor.getState()).toBe("fallback");
    expect(fallback).toHaveBeenCalledTimes(1);
    expect(media.stop).toHaveBeenCalledTimes(1);
  });

  it("falls back to keyboard when microphone permission never resolves", async () => {
    const fallback = vi.fn();
    const actor = new ActorSession({
      brief: pack.brief,
      callbacks: { onFallback: fallback },
      dependencies: {
        getUserMedia: () => new Promise(() => undefined),
        wait: async () => undefined,
      },
    });

    await expect(actor.connect()).resolves.toBe(false);
    expect(actor.getState()).toBe("fallback");
    expect(fallback).toHaveBeenCalledWith(
      expect.stringContaining("keyboard remains available"),
    );
  });
});
