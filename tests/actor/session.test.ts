import { describe, expect, it, vi } from "vitest";

import lessonPackJson from "@/content/lessons/ml-optimization.lesson-pack.json";
import {
  ActorSession,
  ACTOR_ACKNOWLEDGEMENT,
  INPUT_SPEECH_QUIET_MS,
  REALTIME_CALLS_URL,
  SESSION_UPDATE_TIMEOUT_MS,
  buildRealtimeSessionUpdate,
  normalizeTranscript,
  transcriptsEquivalent,
  type CaptionUpdate,
  type RealtimeLanguage,
  type RealtimeTraceEntry,
  type StudentTranscriptDisposition,
} from "@/lib/actor/session";
import { openAiActorTools } from "@/lib/actor/tools";
import { learnerCopy } from "@/lib/i18n/learner-copy";
import { lessonPackSchema } from "@/lib/lesson/types";

const pack = lessonPackSchema.parse(lessonPackJson);

class FakeDataChannel {
  readyState: RTCDataChannelState = "open";
  sent: Record<string, unknown>[] = [];
  onopen: ((this: RTCDataChannel, ev: Event) => unknown) | null = null;
  onmessage: ((this: RTCDataChannel, ev: MessageEvent) => unknown) | null = null;
  onerror: ((this: RTCDataChannel, ev: Event) => unknown) | null = null;
  onclose: ((this: RTCDataChannel, ev: Event) => unknown) | null = null;
  autoSessionUpdated = true;

  send(value: string) {
    const event = JSON.parse(value) as Record<string, unknown>;
    this.sent.push(event);
    if (event.type === "session.update" && this.autoSessionUpdated) {
      this.emit({ type: "session.updated", session: { type: "realtime" } });
    }
  }

  close() {
    this.readyState = "closed";
  }

  emitClose() {
    this.readyState = "closed";
    this.onclose?.call(
      this as unknown as RTCDataChannel,
      new Event("close"),
    );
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
  onStudentTranscript?: (
    text: string,
    responseLanguage?: RealtimeLanguage,
  ) =>
    | StudentTranscriptDisposition
    | void
    | Promise<StudentTranscriptDisposition | void>;
  traces?: RealtimeTraceEntry[];
  autoSessionUpdated?: boolean;
}) {
  const peer = new FakePeer();
  peer.channel.autoSessionUpdated = options?.autoSessionUpdated ?? true;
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
      onStudentTranscript: options?.onStudentTranscript,
      onTrace: (entry) => options?.traces?.push(entry),
    },
    dependencies: {
      fetch: fetchImpl,
      createPeerConnection: () =>
        peer as unknown as RTCPeerConnection,
      getUserMedia: async () => media.stream,
      wait: async (milliseconds) =>
        milliseconds === SESSION_UPDATE_TIMEOUT_MS
          ? new Promise(() => undefined)
          : undefined,
    },
  });
  return { actor, peer, channel: peer.channel, media, fetchImpl };
}

function emitActorTranscript(
  channel: FakeDataChannel,
  itemId: string,
  transcript: string,
) {
  channel.emit({
    type: "response.output_audio_transcript.done",
    item_id: itemId,
    content_index: 0,
    transcript,
  });
}

describe("Actor Realtime GA session", () => {
  it("does not become ready or allow the opening until session.updated arrives", async () => {
    const { actor, channel } = connectedHarness({
      autoSessionUpdated: false,
    });
    const connecting = actor.connect();
    await vi.waitFor(() =>
      expect(
        channel.sent.some((event) => event.type === "session.update"),
      ).toBe(true),
    );

    expect(actor.getState()).toBe("connecting");
    expect(actor.injectConclusion("opening")).toBe(false);

    channel.emit({ type: "session.updated", session: { type: "realtime" } });
    await expect(connecting).resolves.toBe(true);
    expect(actor.getState()).toBe("connected");
    expect(actor.injectConclusion("opening")).toBe(true);
  });

  it("records content-free dev trace events and exposes terminal response status", async () => {
    const traces: RealtimeTraceEntry[] = [];
    const { actor, channel } = connectedHarness({ traces });
    await actor.connect();
    channel.emit({
      type: "response.output_audio_transcript.delta",
      item_id: "item-1",
      delta: "secret spoken content",
    });
    channel.emit({
      type: "response.done",
      response: {
        id: "response-1",
        status: "cancelled",
        status_details: { type: "cancelled", reason: "turn_detected" },
      },
    });

    expect(traces.map((entry) => entry.event)).toEqual(
      expect.arrayContaining([
        "data_channel.open",
        "session.update",
        "session.updated",
        "response.output_audio_transcript.delta",
        "response.done",
      ]),
    );
    expect(JSON.stringify(traces)).not.toContain("secret spoken content");
    expect(traces.at(-1)).toMatchObject({
      event: "response.done",
      status: "cancelled",
      detail: '{"type":"cancelled","reason":"turn_detected"}',
    });
    expect(actor.getState()).toBe("connected");
  });

  it.each(["failed", "incomplete"])(
    "falls back visibly and clears queued responses when a response ends %s",
    async (status) => {
      const fallback = vi.fn();
      const { actor, channel } = connectedHarness({ onFallback: fallback });
      await actor.connect();
      channel.sent.length = 0;
      actor.injectConclusion("first");
      actor.injectConclusion("must never be sent");
      channel.emit({
        type: "response.done",
        response: { id: "response-1", status },
      });

      expect(actor.getState()).toBe("fallback");
      expect(fallback).toHaveBeenCalledWith(`Realtime response ${status}`);
      expect(
        channel.sent.filter(
          (event) => event.type === "conversation.item.create",
        ),
      ).toHaveLength(1);
      expect(
        channel.sent.filter((event) => event.type === "response.create"),
      ).toHaveLength(1);
    },
  );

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

    expect(normalizeTranscript("negative 2 point 22")).toBe("negative222");
    expect(
      transcriptsEquivalent("negative 2.22!", "negative 2 point 22"),
    ).toBe(true);
    channel.emit({
      type: "response.output_audio_transcript.delta",
      item_id: "item-1",
      content_index: 0,
      delta: "negative 2.22",
    });
    channel.emit({
      type: "response.output_audio_transcript.done",
      item_id: "item-1",
      content_index: 0,
      transcript: "negative 2.22!",
    });
    channel.emit({
      type: "response.output_audio_transcript.done",
      item_id: "item-1",
      content_index: 0,
      transcript: "negative 2 point 22",
    });

    expect(captions.filter((caption) => caption.final)).toEqual([
      { speaker: "actor", text: "negative 2.22!", final: true },
    ]);
  });

  it("deduplicates student finals by Realtime item, not transcript content", async () => {
    const captions: CaptionUpdate[] = [];
    const onStudentTranscript = vi.fn(
      (): StudentTranscriptDisposition => "accepted",
    );
    const { actor, channel } = connectedHarness({
      captions,
      onStudentTranscript,
    });
    await actor.connect();
    channel.sent.length = 0;
    const transcript =
      "High condition number makes stable gradient descent slow along the flat direction.";

    channel.emit({
      type: "conversation.item.input_audio_transcription.completed",
      item_id: "utterance-1",
      transcript,
    });
    channel.emit({
      type: "conversation.item.input_audio_transcription.completed",
      item_id: "utterance-1",
      transcript,
    });

    expect(onStudentTranscript).toHaveBeenCalledTimes(1);
    expect(onStudentTranscript).toHaveBeenCalledWith(transcript, "en");
    expect(
      captions.filter(
        (caption) => caption.speaker === "student" && caption.final,
      ),
    ).toHaveLength(1);
    expect(
      channel.sent.filter((event) => event.type === "response.create"),
    ).toHaveLength(1);

    channel.emit({
      type: "response.created",
      response: { id: "ack-1" },
    });
    emitActorTranscript(channel, "dedupe-ack-item", ACTOR_ACKNOWLEDGEMENT);
    channel.emit({
      type: "response.done",
      response: { id: "ack-1", status: "completed" },
    });
    await Promise.resolve();
    channel.emit({
      type: "conversation.item.input_audio_transcription.completed",
      item_id: "utterance-2",
      transcript,
    });

    expect(onStudentTranscript).toHaveBeenCalledTimes(2);
    expect(onStudentTranscript).toHaveBeenLastCalledWith(transcript, "en");
    expect(
      captions.filter(
        (caption) => caption.speaker === "student" && caption.final,
      ),
    ).toHaveLength(2);
    expect(
      channel.sent.filter((event) => event.type === "response.create"),
    ).toHaveLength(2);
  });

  it("uses each completed item's event language across a session language switch", async () => {
    let resolveDisposition!: (
      disposition: StudentTranscriptDisposition,
    ) => void;
    const disposition = new Promise<StudentTranscriptDisposition>(
      (resolve) => {
        resolveDisposition = resolve;
      },
    );
    const onStudentTranscript = vi.fn(
      (
        text: string,
      ):
        | StudentTranscriptDisposition
        | Promise<StudentTranscriptDisposition> =>
        text === "必ず安全だと思います。" ? disposition : "accepted",
    );
    const { actor, channel } = connectedHarness({ onStudentTranscript });
    await actor.connect();
    actor.setLanguage("ja");
    channel.sent.length = 0;

    actor.setLanguage("fr");
    channel.emit({
      type: "conversation.item.input_audio_transcription.completed",
      item_id: "utterance-ja",
      transcript: "必ず安全だと思います。",
      languages: [{ code: "ja", confidence: 0.99 }],
    });
    expect(onStudentTranscript).toHaveBeenCalledWith(
      "必ず安全だと思います。",
      "ja",
    );
    expect(
      channel.sent.filter((event) => event.type === "response.create"),
    ).toHaveLength(0);

    resolveDisposition("accepted");
    await Promise.resolve();
    await Promise.resolve();

    let acknowledgementRequests = channel.sent.filter(
      (event) => event.type === "response.create",
    );
    expect(acknowledgementRequests).toHaveLength(1);
    expect(JSON.stringify(acknowledgementRequests[0])).toContain(
      learnerCopy("ja").acknowledgement,
    );
    expect(JSON.stringify(acknowledgementRequests[0])).not.toContain(
      learnerCopy("fr").acknowledgement,
    );

    channel.emit({
      type: "response.created",
      response: { id: "ack-ja" },
    });
    emitActorTranscript(
      channel,
      "language-ack-ja-item",
      learnerCopy("ja").acknowledgement,
    );
    channel.emit({
      type: "response.done",
      response: { id: "ack-ja", status: "completed" },
    });
    await Promise.resolve();
    channel.emit({
      type: "conversation.item.input_audio_transcription.completed",
      item_id: "utterance-fr",
      transcript: "Pourquoi est-ce plus sûr ?",
      languages: ["fr"],
    });

    expect(onStudentTranscript).toHaveBeenLastCalledWith(
      "Pourquoi est-ce plus sûr ?",
      "fr",
    );
    acknowledgementRequests = channel.sent.filter(
      (event) => event.type === "response.create",
    );
    expect(acknowledgementRequests).toHaveLength(2);
    expect(JSON.stringify(acknowledgementRequests[1])).toContain(
      learnerCopy("fr").acknowledgement,
    );
  });

  it("waits for stable speech idle without dropping inter-gap transcripts", async () => {
    vi.useFakeTimers();
    try {
      const onStudentTranscript = vi.fn(
        (): StudentTranscriptDisposition => "accepted",
      );
      const { actor, channel } = connectedHarness({ onStudentTranscript });
      await actor.connect();
      actor.setLanguage("ja");
      channel.sent.length = 0;

      channel.emit({
        type: "input_audio_buffer.speech_started",
        item_id: "utterance-ja",
      });
      actor.setLanguage("fr");
      channel.emit({
        type: "input_audio_buffer.speech_stopped",
        item_id: "utterance-ja",
      });
      channel.emit({
        type: "conversation.item.input_audio_transcription.completed",
        item_id: "utterance-ja",
        transcript: "小さい学習率なら。",
      });
      actor.injectConclusion("lesson conclusion");

      expect(onStudentTranscript).toHaveBeenCalledWith(
        "小さい学習率なら。",
        "ja",
      );
      expect(
        channel.sent.filter((event) => event.type === "response.create"),
      ).toHaveLength(0);

      await vi.advanceTimersByTimeAsync(INPUT_SPEECH_QUIET_MS - 200);
      channel.emit({
        type: "input_audio_buffer.speech_started",
        item_id: "utterance-fr",
      });
      await vi.advanceTimersByTimeAsync(INPUT_SPEECH_QUIET_MS);
      expect(
        channel.sent.filter((event) => event.type === "response.create"),
      ).toHaveLength(0);

      channel.emit({
        type: "input_audio_buffer.speech_stopped",
        item_id: "utterance-fr",
      });
      channel.emit({
        type: "conversation.item.input_audio_transcription.completed",
        item_id: "utterance-fr",
        transcript: "Pourquoi est-ce plus sûr ?",
        languages: [{ code: "fr" }],
      });
      expect(onStudentTranscript).toHaveBeenLastCalledWith(
        "Pourquoi est-ce plus sûr ?",
        "fr",
      );
      expect(onStudentTranscript).toHaveBeenCalledTimes(2);

      await vi.advanceTimersByTimeAsync(INPUT_SPEECH_QUIET_MS - 1);
      expect(
        channel.sent.filter((event) => event.type === "response.create"),
      ).toHaveLength(0);
      await vi.advanceTimersByTimeAsync(1);
      expect(
        channel.sent.filter((event) => event.type === "response.create"),
      ).toHaveLength(1);

      channel.emit({
        type: "response.created",
        response: { id: "ack-ja" },
      });
      emitActorTranscript(
        channel,
        "quiet-ack-ja-item",
        learnerCopy("ja").acknowledgement,
      );
      channel.emit({
        type: "response.done",
        response: { id: "ack-ja", status: "completed" },
      });
      await Promise.resolve();
      channel.emit({
        type: "response.created",
        response: { id: "conclusion" },
      });
      emitActorTranscript(
        channel,
        "quiet-conclusion-item",
        "lesson conclusion",
      );
      channel.emit({
        type: "response.done",
        response: { id: "conclusion", status: "completed" },
      });
      await Promise.resolve();

      const items = channel.sent
        .filter((event) => event.type === "conversation.item.create")
        .map((event) => JSON.stringify(event));
      expect(items).toHaveLength(3);
      expect(items[0]).toContain(learnerCopy("ja").acknowledgement);
      expect(items[1]).toContain(
        "DIRECTOR_CONCLUSION_VERBATIM\\nlesson conclusion",
      );
      expect(items[2]).toContain(learnerCopy("fr").acknowledgement);
      expect(
        channel.sent.filter((event) => event.type === "response.cancel"),
      ).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("serializes protected acknowledgements and conclusions without cancelling them", async () => {
    const onStudentTranscript = vi.fn(
      (): StudentTranscriptDisposition => "accepted",
    );
    const { actor, channel } = connectedHarness({ onStudentTranscript });
    await actor.connect();
    channel.sent.length = 0;

    channel.emit({
      type: "conversation.item.input_audio_transcription.completed",
      item_id: "utterance-1",
      transcript: "first",
    });
    actor.injectConclusion("first conclusion");
    channel.emit({
      type: "conversation.item.input_audio_transcription.completed",
      item_id: "utterance-2",
      transcript: "second",
    });

    expect(
      channel.sent.filter((event) => event.type === "response.cancel"),
    ).toHaveLength(0);
    channel.emit({
      type: "response.created",
      response: { id: "ack-1" },
    });
    emitActorTranscript(channel, "ack-1-item", ACTOR_ACKNOWLEDGEMENT);
    channel.emit({
      type: "response.done",
      response: { id: "ack-1", status: "completed" },
    });
    await Promise.resolve();
    channel.emit({
      type: "response.created",
      response: { id: "conclusion-1" },
    });
    emitActorTranscript(
      channel,
      "conclusion-1-item",
      "first conclusion",
    );
    channel.emit({
      type: "response.done",
      response: { id: "conclusion-1", status: "completed" },
    });
    await Promise.resolve();

    const items = channel.sent
      .filter((event) => event.type === "conversation.item.create")
      .map((event) => JSON.stringify(event));
    expect(items).toHaveLength(3);
    expect(items[0]).toContain("ACKNOWLEDGEMENT_VERBATIM");
    expect(items[1]).toContain(
      "DIRECTOR_CONCLUSION_VERBATIM\\nfirst conclusion",
    );
    expect(items[2]).toContain("ACKNOWLEDGEMENT_VERBATIM");
    expect(
      channel.sent.filter((event) => event.type === "response.cancel"),
    ).toHaveLength(0);
  });

  it("retries a partial verbatim response after quiet and preserves the queued turn", async () => {
    vi.useFakeTimers();
    try {
      const captions: CaptionUpdate[] = [];
      const onStudentTranscript = vi.fn(
        (): StudentTranscriptDisposition => "accepted",
      );
      const { actor, channel } = connectedHarness({
        captions,
        onStudentTranscript,
      });
      await actor.connect();
      actor.setLanguage("fr");
      channel.sent.length = 0;
      const conclusion =
        "A complete protected conclusion must survive the next speech fragment.";

      actor.injectConclusion(conclusion);
      channel.emit({
        type: "response.created",
        response: { id: "conclusion-initial" },
      });
      channel.emit({
        type: "input_audio_buffer.speech_started",
        item_id: "queued-fr",
      });
      channel.emit({
        type: "input_audio_buffer.speech_stopped",
        item_id: "queued-fr",
      });
      channel.emit({
        type: "conversation.item.input_audio_transcription.completed",
        item_id: "queued-fr",
        transcript: "Continuez.",
        languages: [{ code: "fr" }],
      });
      emitActorTranscript(
        channel,
        "conclusion-partial-item",
        "A complete protected conclusion",
      );
      channel.emit({
        type: "response.done",
        response: { id: "conclusion-initial", status: "completed" },
      });

      expect(onStudentTranscript).toHaveBeenCalledWith(
        "Continuez.",
        "fr",
      );
      expect(
        captions.filter(
          (caption) => caption.speaker === "actor" && caption.final,
        ),
      ).toHaveLength(0);
      expect(
        channel.sent.filter((event) => event.type === "response.create"),
      ).toHaveLength(1);

      await vi.advanceTimersByTimeAsync(INPUT_SPEECH_QUIET_MS);
      expect(
        channel.sent.filter((event) => event.type === "response.create"),
      ).toHaveLength(2);
      channel.emit({
        type: "response.created",
        response: { id: "conclusion-retry" },
      });
      emitActorTranscript(
        channel,
        "conclusion-full-item",
        conclusion,
      );
      channel.emit({
        type: "response.done",
        response: { id: "conclusion-retry", status: "completed" },
      });
      await Promise.resolve();

      const finalActorCaptions = captions.filter(
        (caption) => caption.speaker === "actor" && caption.final,
      );
      expect(finalActorCaptions).toEqual([
        { speaker: "actor", text: conclusion, final: true },
      ]);
      const responseCreates = channel.sent.filter(
        (event) => event.type === "response.create",
      );
      expect(responseCreates).toHaveLength(3);
      expect(JSON.stringify(responseCreates[1])).toContain(conclusion);
      expect(JSON.stringify(responseCreates[2])).toContain(
        learnerCopy("fr").acknowledgement,
      );
      expect(
        channel.sent.filter((event) => event.type === "response.cancel"),
      ).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("falls back honestly after bounded verbatim retries are exhausted", async () => {
    vi.useFakeTimers();
    try {
      const captions: CaptionUpdate[] = [];
      const fallback = vi.fn();
      const { actor, channel } = connectedHarness({
        captions,
        onFallback: fallback,
      });
      await actor.connect();
      channel.sent.length = 0;

      actor.injectConclusion("The complete expected conclusion.");
      channel.emit({
        type: "response.created",
        response: { id: "attempt-1" },
      });
      emitActorTranscript(channel, "attempt-1-item", "The complete");
      channel.emit({
        type: "response.done",
        response: { id: "attempt-1", status: "completed" },
      });
      await vi.advanceTimersByTimeAsync(INPUT_SPEECH_QUIET_MS);
      channel.emit({
        type: "response.created",
        response: { id: "attempt-2" },
      });
      emitActorTranscript(channel, "attempt-2-item", "The complete");
      channel.emit({
        type: "response.done",
        response: { id: "attempt-2", status: "completed" },
      });

      expect(actor.getState()).toBe("fallback");
      expect(fallback).toHaveBeenCalledWith(
        "Realtime verbatim response was incomplete after 2 attempts",
      );
      expect(
        channel.sent.filter((event) => event.type === "response.create"),
      ).toHaveLength(2);
      expect(
        captions.filter(
          (caption) => caption.speaker === "actor" && caption.final,
        ),
      ).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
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
      create_response: false,
      interrupt_response: false,
    });
    expect(update.session.audio.input.transcription).toBeDefined();
    expect(update.session.audio.input.transcription).toMatchObject({
      model: "gpt-transcribe",
      languages: ["en"],
      prompt: expect.stringContaining(
        "A student is speaking English in a live classroom discussion.",
      ),
      keywords: expect.arrayContaining([
        "eta",
        "lambda",
        "kappa",
        "Global learning rate",
      ]),
    });
    expect(update.session.audio.input.transcription).not.toHaveProperty(
      "language",
    );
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

  it("updates only Realtime speech and input recognition language", async () => {
    const { actor, channel } = connectedHarness();
    await actor.connect();
    channel.sent.length = 0;

    actor.setLanguage("zh");

    const update = channel.sent.at(-1) as ReturnType<
      typeof buildRealtimeSessionUpdate
    >;
    expect(update.type).toBe("session.update");
    expect(update.session.audio.input.transcription).toMatchObject({
      model: "gpt-transcribe",
      languages: ["zh"],
      prompt: expect.stringContaining(
        "A student is speaking Mandarin Chinese in a live classroom discussion.",
      ),
    });
    expect(update.session.audio.input.transcription).not.toHaveProperty(
      "language",
    );
    expect(update.session.instructions).toContain(
      "Use Mandarin Chinese for your live spoken",
    );
    expect(channel.sent).toHaveLength(1);

    actor.setLanguage("zh");
    expect(channel.sent).toHaveLength(1);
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

    let items = channel.sent.filter(
      (event) => event.type === "conversation.item.create",
    );
    expect(items).toHaveLength(1);
    expect(JSON.stringify(items[0])).toContain(
      "small learning rates are always safe",
    );
    expect(JSON.stringify(items[0])).toContain(
      "ACKNOWLEDGEMENT_VERBATIM",
    );
    expect(JSON.stringify(items[0])).toContain(ACTOR_ACKNOWLEDGEMENT);
    expect(
      channel.sent.filter((event) => event.type === "response.create"),
    ).toHaveLength(1);
    expect(
      JSON.stringify(
        channel.sent.filter((event) => event.type === "response.create")[0],
      ),
    ).toContain(
      `Speak exactly this acknowledgement and nothing else:\\n${ACTOR_ACKNOWLEDGEMENT}`,
    );

    channel.emit({
      type: "response.created",
      response: { id: "keyboard-response" },
    });
    emitActorTranscript(
      channel,
      "keyboard-response-item",
      ACTOR_ACKNOWLEDGEMENT,
    );
    channel.emit({
      type: "response.done",
      response: { id: "keyboard-response", status: "completed" },
    });
    await Promise.resolve();

    items = channel.sent.filter(
      (event) => event.type === "conversation.item.create",
    );
    expect(items).toHaveLength(2);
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

  it("uses the selected language for the deterministic acknowledgement", async () => {
    const { actor, channel } = connectedHarness();
    await actor.connect();
    actor.setLanguage("es");
    channel.sent.length = 0;

    expect(actor.sendKeyboardText("Quiero probar otra tasa.")).toBe(true);
    const payload = JSON.stringify(channel.sent);
    expect(payload).toContain(learnerCopy("es").acknowledgement);
    expect(payload).not.toContain(ACTOR_ACKNOWLEDGEMENT);
  });

  it("serializes four Director conclusions and advances only after completed", async () => {
    const { actor, channel } = connectedHarness();
    await actor.connect();
    channel.sent.length = 0;

    const conclusions = ["one", "two", "three", "four"];
    for (const conclusion of conclusions) {
      expect(actor.injectConclusion(conclusion)).toBe(true);
    }

    const sentOfType = (type: string) =>
      channel.sent.filter((event) => event.type === type);
    expect(sentOfType("conversation.item.create")).toHaveLength(1);
    expect(sentOfType("response.create")).toHaveLength(1);

    for (let index = 0; index < 3; index += 1) {
      const id = `response-${index + 1}`;
      channel.emit({ type: "response.created", response: { id } });
      emitActorTranscript(
        channel,
        `${id}-item`,
        conclusions[index],
      );
      channel.emit({
        type: "response.done",
        response: { id, status: "completed" },
      });
      await Promise.resolve();
      expect(sentOfType("conversation.item.create")).toHaveLength(index + 2);
      expect(sentOfType("response.create")).toHaveLength(index + 2);
    }

    expect(
      sentOfType("conversation.item.create").map((event) =>
        JSON.stringify(event),
      ),
    ).toEqual([
      expect.stringContaining("DIRECTOR_CONCLUSION_VERBATIM\\none"),
      expect.stringContaining("DIRECTOR_CONCLUSION_VERBATIM\\ntwo"),
      expect.stringContaining("DIRECTOR_CONCLUSION_VERBATIM\\nthree"),
      expect.stringContaining("DIRECTOR_CONCLUSION_VERBATIM\\nfour"),
    ]);
    expect(
      sentOfType("response.create").map((event) => JSON.stringify(event)),
    ).toEqual([
      expect.stringContaining("Speak exactly this conclusion and nothing else:\\none"),
      expect.stringContaining("Speak exactly this conclusion and nothing else:\\ntwo"),
      expect.stringContaining("Speak exactly this conclusion and nothing else:\\nthree"),
      expect.stringContaining("Speak exactly this conclusion and nothing else:\\nfour"),
    ]);
  });

  it("resumes the explicit response queue after a cancellation", async () => {
    const { actor, channel } = connectedHarness();
    await actor.connect();
    channel.sent.length = 0;
    actor.injectConclusion("first");
    actor.injectConclusion("after interruption");

    channel.emit({
      type: "response.created",
      response: { id: "cancelled-response" },
    });
    channel.emit({
      type: "response.done",
      response: {
        id: "cancelled-response",
        status: "cancelled",
        status_details: { type: "cancelled", reason: "turn_detected" },
      },
    });
    await Promise.resolve();
    expect(
      channel.sent.filter((event) => event.type === "response.create"),
    ).toHaveLength(2);
    expect(actor.getState()).toBe("connected");

    expect(
      JSON.stringify(
        channel.sent.filter(
          (event) => event.type === "conversation.item.create",
        )[1],
      ),
    ).toContain("after interruption");
  });

  it("lets transcript disposition suppress split VAD tails without autonomous Actor replies", async () => {
    const captions: CaptionUpdate[] = [];
    let actor!: ActorSession;
    const onStudentTranscript = vi.fn(
      (text: string): StudentTranscriptDisposition => {
        if (text === "我想从头开始学。") {
          actor.injectConclusion("Sure, let's start from the beginning.", {
            interruptible: false,
          });
          return "handled";
        }
        if (
          text === "步骤 Hackathon 流程。" ||
          text === "请从课程第一步开始。" ||
          text === "请从课程第一部开始。"
        ) {
          return "suppressed";
        }
        return "accepted";
      },
    );
    const harness = connectedHarness({
      captions,
      onStudentTranscript,
    });
    actor = harness.actor;
    const { channel } = harness;
    await actor.connect();
    channel.sent.length = 0;

    for (const [itemId, transcript] of [
      ["student-1", "我想从头开始学。"],
      ["student-2", "步骤 Hackathon 流程。"],
      ["student-3", "请从课程第一步开始。"],
      ["student-4", "请从课程第一部开始。"],
    ]) {
      channel.emit({
        type: "conversation.item.input_audio_transcription.completed",
        item_id: itemId,
        transcript,
      });
    }

    expect(onStudentTranscript).toHaveBeenCalledTimes(4);
    expect(
      channel.sent.filter((event) => event.type === "response.create"),
    ).toHaveLength(1);
    expect(
      channel.sent.filter((event) => event.type === "response.cancel"),
    ).toHaveLength(0);

    channel.emit({
      type: "response.created",
      response: { id: "fixed-start-over" },
    });
    channel.emit({
      type: "conversation.item.input_audio_transcription.completed",
      item_id: "student-5",
      transcript: "Why do we begin with the round bowl?",
    });
    expect(onStudentTranscript).toHaveBeenCalledTimes(5);
    expect(
      channel.sent.filter((event) => event.type === "response.cancel"),
    ).toHaveLength(0);
    expect(
      channel.sent.filter((event) => event.type === "response.create"),
    ).toHaveLength(1);

    channel.emit({
      type: "response.output_audio_transcript.delta",
      item_id: "fixed-start-over-item",
      content_index: 0,
      delta: "Sure, let's start from the beginning.",
    });
    channel.emit({
      type: "response.output_audio_transcript.done",
      item_id: "fixed-start-over-item",
      content_index: 0,
      transcript: "Sure, let's start from the beginning.",
    });
    channel.emit({
      type: "response.done",
      response: { id: "fixed-start-over", status: "completed" },
    });
    await Promise.resolve();

    expect(
      channel.sent.filter((event) => event.type === "response.create"),
    ).toHaveLength(2);
    expect(
      JSON.stringify(
        channel.sent.filter((event) => event.type === "response.create")[1],
      ),
    ).toContain(
      `Speak exactly this acknowledgement and nothing else:\\n${ACTOR_ACKNOWLEDGEMENT}`,
    );
    expect(
      JSON.stringify(
        channel.sent.filter(
          (event) => event.type === "conversation.item.create",
        )[1],
      ),
    ).toContain("ACKNOWLEDGEMENT_VERBATIM");
    expect(
      JSON.stringify(
        channel.sent.filter(
          (event) => event.type === "conversation.item.create",
        )[1],
      ),
    ).toContain(ACTOR_ACKNOWLEDGEMENT);

    channel.emit({
      type: "response.created",
      response: { id: "fixed-acknowledgement" },
    });
    channel.emit({
      type: "response.output_audio_transcript.delta",
      item_id: "fixed-acknowledgement-item",
      content_index: 0,
      delta: ACTOR_ACKNOWLEDGEMENT,
    });
    channel.emit({
      type: "response.output_audio_transcript.done",
      item_id: "fixed-acknowledgement-item",
      content_index: 0,
      transcript: ACTOR_ACKNOWLEDGEMENT,
    });
    channel.emit({
      type: "response.done",
      response: { id: "fixed-acknowledgement", status: "completed" },
    });
    expect(
      captions.filter(
        (caption) =>
          caption.speaker === "actor" &&
          caption.final &&
          caption.text === "Sure, let's start from the beginning.",
      ),
    ).toHaveLength(1);
    expect(
      captions.filter(
        (caption) =>
          caption.speaker === "actor" &&
          caption.final &&
          caption.text === ACTOR_ACKNOWLEDGEMENT,
      ),
    ).toHaveLength(1);
  });

  it("clears queued responses when the data channel closes", async () => {
    vi.useFakeTimers();
    try {
      const fallback = vi.fn();
      const { actor, channel } = connectedHarness({ onFallback: fallback });
      await actor.connect();
      channel.sent.length = 0;
      channel.emit({
        type: "input_audio_buffer.speech_started",
        item_id: "closing-utterance",
      });
      actor.injectConclusion("first");
      actor.injectConclusion("must be discarded");
      channel.emit({
        type: "input_audio_buffer.speech_stopped",
        item_id: "closing-utterance",
      });

      channel.emitClose();
      await vi.advanceTimersByTimeAsync(INPUT_SPEECH_QUIET_MS);

      expect(actor.getState()).toBe("fallback");
      expect(fallback).toHaveBeenCalledWith("Realtime data channel closed");
      expect(
        channel.sent.filter(
          (event) => event.type === "conversation.item.create",
        ),
      ).toHaveLength(0);
      expect(
        channel.sent.filter((event) => event.type === "response.create"),
      ).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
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

  it("preserves the safe client-secret failure detail for voice recovery", async () => {
    const fallback = vi.fn();
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toBe("/api/rt-secret");
      return jsonResponse(
        {
          error: "Realtime client-secret request failed",
          detail: "fetch failed",
        },
        502,
      );
    }) as unknown as typeof fetch;
    const { actor } = connectedHarness({ fetchImpl, onFallback: fallback });

    await expect(actor.connect()).resolves.toBe(false);
    expect(fallback).toHaveBeenCalledWith(
      "Voice unavailable: Realtime client-secret request failed: fetch failed",
    );
  });
});
