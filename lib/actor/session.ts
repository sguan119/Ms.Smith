import type { Brief, JsonValue } from "@/lib/lesson/types";

import { buildActorInstructions } from "./prompt";
import { openAiActorTools, parseActorToolArguments } from "./tools";

export const REALTIME_CALLS_URL =
  "https://api.openai.com/v1/realtime/calls";
export const REALTIME_MODEL = "gpt-realtime";
export const MAX_SDP_ATTEMPTS = 3;
export const MICROPHONE_PERMISSION_TIMEOUT_MS = 10_000;

type RealtimeEvent = {
  type?: string;
  [key: string]: unknown;
};

export type ActorConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "fallback"
  | "closed";

export type CaptionUpdate = {
  speaker: "student" | "actor";
  text: string;
  final: boolean;
};

export type ActorToolResult = {
  ok: boolean;
  output?: JsonValue;
  error?: string;
};

export type ActorSessionCallbacks = {
  onStateChange?: (state: ActorConnectionState, detail?: string) => void;
  onCaption?: (caption: CaptionUpdate) => void;
  onStudentTranscript?: (text: string) => void | Promise<void>;
  onActorTool?: (
    name: string,
    arguments_: unknown,
  ) => ActorToolResult | Promise<ActorToolResult>;
  onRemoteStream?: (stream: MediaStream) => void;
  onFallback?: (reason: string) => void;
};

export type ActorSessionDependencies = {
  fetch: typeof fetch;
  createPeerConnection: () => RTCPeerConnection;
  getUserMedia: (
    constraints: MediaStreamConstraints,
  ) => Promise<MediaStream>;
  wait: (milliseconds: number) => Promise<void>;
};

export type ActorSessionOptions = {
  brief: Brief;
  callbacks?: ActorSessionCallbacks;
  dependencies?: Partial<ActorSessionDependencies>;
};

type Secret = {
  value: string;
  model: string;
};

const defaultDependencies: ActorSessionDependencies = {
  fetch: (...arguments_) => fetch(...arguments_),
  createPeerConnection: () => new RTCPeerConnection(),
  getUserMedia: (constraints) =>
    navigator.mediaDevices.getUserMedia(constraints),
  wait: (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds)),
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function retryableSdpStatus(status: number): boolean {
  return status === 401 || status === 429 || status >= 500;
}

export function normalizeTranscript(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[−–—]/g, "-")
    .replace(/点/g, ".")
    .replace(/[\s\p{P}\p{S}]+/gu, "");
}

export function transcriptsEquivalent(left: string, right: string): boolean {
  const normalizedLeft = normalizeTranscript(left);
  return (
    normalizedLeft.length > 0 &&
    normalizedLeft === normalizeTranscript(right)
  );
}

export function buildRealtimeSessionUpdate(brief: Brief) {
  return {
    type: "session.update",
    session: {
      type: "realtime",
      model: REALTIME_MODEL,
      instructions: buildActorInstructions(brief),
      tools: openAiActorTools,
      tool_choice: "auto",
      output_modalities: ["audio"],
      audio: {
        input: {
          transcription: { model: "gpt-4o-mini-transcribe" },
          turn_detection: {
            type: "server_vad",
            create_response: true,
            interrupt_response: true,
          },
        },
        output: { voice: "alloy" },
      },
    },
  };
}

export class ActorSession {
  private readonly brief: Brief;
  private readonly callbacks: ActorSessionCallbacks;
  private readonly dependencies: ActorSessionDependencies;
  private peer: RTCPeerConnection | null = null;
  private channel: RTCDataChannel | null = null;
  private microphone: MediaStream | null = null;
  private state: ActorConnectionState = "idle";
  private fallbackSent = false;
  private briefInjected = false;
  private activeResponses = new Set<string>();
  private pendingToolFollowup = false;
  private followupScheduled = false;
  private callNames = new Map<string, string>();
  private actorTranscript = new Map<string, string>();
  private finalTranscripts = new Map<string, string>();

  constructor(options: ActorSessionOptions) {
    this.brief = options.brief;
    this.callbacks = options.callbacks ?? {};
    this.dependencies = { ...defaultDependencies, ...options.dependencies };
  }

  getState() {
    return this.state;
  }

  isConnected() {
    return this.state === "connected" && this.channel?.readyState === "open";
  }

  async connect(): Promise<boolean> {
    if (this.state === "connecting" || this.isConnected()) return this.isConnected();
    this.setState("connecting");
    this.fallbackSent = false;
    this.briefInjected = false;
    try {
      this.microphone = await Promise.race([
        this.dependencies.getUserMedia({
          audio: { echoCancellation: true },
        }),
        this.dependencies
          .wait(MICROPHONE_PERMISSION_TIMEOUT_MS)
          .then(() => {
            throw new Error(
              "Microphone permission was not granted; keyboard remains available",
            );
          }),
      ]);
      this.peer = this.dependencies.createPeerConnection();
      this.peer.ontrack = (event) => {
        const stream = event.streams[0];
        if (stream) this.callbacks.onRemoteStream?.(stream);
      };
      this.peer.onconnectionstatechange = () => {
        const connectionState = this.peer?.connectionState;
        if (
          connectionState === "failed" ||
          connectionState === "closed" ||
          connectionState === "disconnected"
        ) {
          this.fallback(`Realtime connection ${connectionState}`);
        }
      };
      for (const track of this.microphone.getTracks()) {
        this.peer.addTrack(track, this.microphone);
      }
      this.channel = this.peer.createDataChannel("oai-events");
      this.bindDataChannel(this.channel);

      const offer = await this.peer.createOffer();
      await this.peer.setLocalDescription(offer);
      if (!offer.sdp) throw new Error("WebRTC offer did not contain SDP");
      const answer = await this.exchangeSdpWithFreshTokens(offer.sdp);
      await this.peer.setRemoteDescription({ type: "answer", sdp: answer });
      await this.waitForOpen(this.channel);
      this.injectBriefOnce();
      this.setState("connected");
      return true;
    } catch (error) {
      this.fallback(`Voice unavailable: ${errorMessage(error)}`);
      return false;
    }
  }

  sendKeyboardText(text: string): boolean {
    const trimmed = text.trim();
    if (!trimmed || !this.isConnected()) return false;
    this.send({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "user",
        content: [{ type: "input_text", text: trimmed }],
      },
    });
    this.requestResponse(
      "Acknowledge briefly without diagnosing or adding a new fact while the Director decides.",
    );
    return true;
  }

  injectConclusion(text: string): boolean {
    if (!text || !this.isConnected()) return false;
    this.send({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "user",
        content: [
          {
            type: "input_text",
            text: `DIRECTOR_CONCLUSION_VERBATIM\n${text}`,
          },
        ],
      },
    });
    this.requestResponse(
      `Speak exactly this conclusion and nothing else:\n${text}`,
    );
    return true;
  }

  close() {
    this.fallbackSent = true;
    this.setState("closed");
    this.cleanup();
  }

  private async mintSecret(): Promise<Secret> {
    const response = await this.dependencies.fetch("/api/rt-secret", {
      method: "POST",
      cache: "no-store",
    });
    const text = await response.text();
    let payload: unknown;
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      throw new Error(`Realtime token route returned HTTP ${response.status}`);
    }
    if (
      !response.ok ||
      typeof payload !== "object" ||
      payload === null ||
      !("value" in payload) ||
      typeof payload.value !== "string"
    ) {
      const detail =
        typeof payload === "object" &&
        payload !== null &&
        "error" in payload &&
        typeof payload.error === "string"
          ? payload.error
          : `HTTP ${response.status}`;
      throw new Error(detail);
    }
    return {
      value: payload.value,
      model:
        "model" in payload && typeof payload.model === "string"
          ? payload.model
          : REALTIME_MODEL,
    };
  }

  private async exchangeSdpWithFreshTokens(offerSdp: string): Promise<string> {
    let lastError = "SDP exchange failed";
    for (let attempt = 1; attempt <= MAX_SDP_ATTEMPTS; attempt += 1) {
      // Realtime client secrets are one-time credentials. Mint inside the retry
      // loop so an SDP retry can never reuse a consumed token.
      const secret = await this.mintSecret();
      const response = await this.dependencies.fetch(REALTIME_CALLS_URL, {
        method: "POST",
        body: offerSdp,
        headers: {
          Authorization: `Bearer ${secret.value}`,
          "Content-Type": "application/sdp",
        },
      });
      if (response.ok) return response.text();
      const detail = (await response.text()).slice(0, 240);
      lastError = `SDP ${response.status}: ${detail}`;
      if (
        attempt === MAX_SDP_ATTEMPTS ||
        !retryableSdpStatus(response.status)
      ) {
        throw new Error(lastError);
      }
      await this.dependencies.wait(attempt * 250);
    }
    throw new Error(lastError);
  }

  private bindDataChannel(channel: RTCDataChannel) {
    channel.onmessage = (message) => {
      try {
        this.handleEvent(JSON.parse(String(message.data)) as RealtimeEvent);
      } catch {
        this.fallback("Realtime sent an invalid event");
      }
    };
    channel.onerror = () => this.fallback("Realtime data channel failed");
    channel.onclose = () => {
      if (this.state !== "closed") this.fallback("Realtime data channel closed");
    };
  }

  private waitForOpen(channel: RTCDataChannel): Promise<void> {
    if (channel.readyState === "open") return Promise.resolve();
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error("Realtime data channel timed out")),
        15_000,
      );
      const priorOpen = channel.onopen;
      channel.onopen = (event) => {
        clearTimeout(timeout);
        if (typeof priorOpen === "function") priorOpen.call(channel, event);
        resolve();
      };
    });
  }

  private injectBriefOnce() {
    if (this.briefInjected) return;
    this.send(buildRealtimeSessionUpdate(this.brief));
    this.briefInjected = true;
  }

  private send(event: Record<string, unknown>) {
    if (!this.channel || this.channel.readyState !== "open") {
      throw new Error("Realtime data channel is not open");
    }
    this.channel.send(JSON.stringify(event));
  }

  private requestResponse(instructions?: string) {
    this.send({
      type: "response.create",
      response: {
        output_modalities: ["audio"],
        ...(instructions ? { instructions } : {}),
      },
    });
  }

  private handleEvent(event: RealtimeEvent) {
    const type = event.type ?? "";
    if (type === "response.created") {
      const response = event.response;
      if (
        typeof response === "object" &&
        response !== null &&
        "id" in response &&
        typeof response.id === "string"
      ) {
        this.activeResponses.add(response.id);
      }
      return;
    }

    if (
      type === "response.output_item.added" ||
      type === "response.output_item.created"
    ) {
      const item = event.item;
      if (
        typeof item === "object" &&
        item !== null &&
        "type" in item &&
        item.type === "function_call" &&
        "name" in item &&
        typeof item.name === "string"
      ) {
        const callId =
          "call_id" in item && typeof item.call_id === "string"
            ? item.call_id
            : "id" in item && typeof item.id === "string"
              ? item.id
              : undefined;
        if (callId) this.callNames.set(callId, item.name);
      }
      return;
    }

    if (type === "response.function_call_arguments.done") {
      void this.handleToolCall(event);
      return;
    }

    if (type === "response.done") {
      const response = event.response;
      if (
        typeof response === "object" &&
        response !== null &&
        "id" in response &&
        typeof response.id === "string"
      ) {
        this.activeResponses.delete(response.id);
      } else {
        this.activeResponses.clear();
      }
      this.scheduleToolFollowup();
      return;
    }

    if (type === "conversation.item.input_audio_transcription.completed") {
      const transcript =
        typeof event.transcript === "string" ? event.transcript.trim() : "";
      const itemId =
        typeof event.item_id === "string" ? event.item_id : "student-latest";
      if (transcript && !this.isDuplicateFinal(itemId, transcript)) {
        this.finalTranscripts.set(itemId, transcript);
        this.callbacks.onCaption?.({
          speaker: "student",
          text: transcript,
          final: true,
        });
        void this.callbacks.onStudentTranscript?.(transcript);
      }
      return;
    }

    if (type === "response.output_audio_transcript.delta") {
      const delta = typeof event.delta === "string" ? event.delta : "";
      const key = this.transcriptKey(event);
      const next = `${this.actorTranscript.get(key) ?? ""}${delta}`;
      this.actorTranscript.set(key, next);
      if (next) {
        this.callbacks.onCaption?.({
          speaker: "actor",
          text: next,
          final: false,
        });
      }
      return;
    }

    if (type === "response.output_audio_transcript.done") {
      const key = this.transcriptKey(event);
      const buffered = this.actorTranscript.get(key) ?? "";
      const transcript =
        typeof event.transcript === "string" && event.transcript.trim()
          ? event.transcript.trim()
          : buffered.trim();
      if (transcript && !this.isDuplicateFinal(key, transcript)) {
        this.finalTranscripts.set(key, transcript);
        this.callbacks.onCaption?.({
          speaker: "actor",
          text: transcript,
          final: true,
        });
      }
      this.actorTranscript.delete(key);
      return;
    }

    if (type === "error") {
      const error = event.error;
      const code =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        typeof error.code === "string"
          ? error.code
          : "";
      if (!code.includes("response_cancel_not_active")) {
        this.fallback(`Realtime error${code ? `: ${code}` : ""}`);
      }
    }
  }

  private async handleToolCall(event: RealtimeEvent) {
    const callId =
      typeof event.call_id === "string" ? event.call_id : undefined;
    if (!callId) return;
    const name =
      typeof event.name === "string"
        ? event.name
        : this.callNames.get(callId) ?? "unknown";
    let arguments_: unknown = {};
    try {
      arguments_ =
        typeof event.arguments === "string"
          ? (JSON.parse(event.arguments) as unknown)
          : {};
    } catch {
      arguments_ = {};
    }
    const parsed = parseActorToolArguments(name, arguments_);
    let result: ActorToolResult;
    if (!parsed.success) {
      // Always let the Stage Manager see over-privileged calls so it can log
      // the mandated Actor-channel no-op.
      result =
        (await this.callbacks.onActorTool?.(name, arguments_)) ?? {
          ok: false,
          error: parsed.error,
        };
    } else {
      result =
        (await this.callbacks.onActorTool?.(name, parsed.data)) ?? {
          ok: false,
          error: "Actor tool handler is unavailable",
        };
    }
    this.send({
      type: "conversation.item.create",
      item: {
        type: "function_call_output",
        call_id: callId,
        output: JSON.stringify(
          result.ok
            ? { ok: true, output: result.output ?? null }
            : { ok: false, error: result.error ?? "rejected" },
        ),
      },
    });
    this.pendingToolFollowup = true;
    this.scheduleToolFollowup();
  }

  private scheduleToolFollowup() {
    if (
      !this.pendingToolFollowup ||
      this.activeResponses.size > 0 ||
      this.followupScheduled ||
      !this.isConnected()
    ) {
      return;
    }
    this.followupScheduled = true;
    queueMicrotask(() => {
      this.followupScheduled = false;
      if (
        this.pendingToolFollowup &&
        this.activeResponses.size === 0 &&
        this.isConnected()
      ) {
        this.pendingToolFollowup = false;
        this.requestResponse();
      }
    });
  }

  private transcriptKey(event: RealtimeEvent) {
    const itemId =
      typeof event.item_id === "string" ? event.item_id : "actor-latest";
    const contentIndex =
      typeof event.content_index === "number" ? event.content_index : 0;
    return `${itemId}:${contentIndex}`;
  }

  private isDuplicateFinal(key: string, transcript: string) {
    const prior = this.finalTranscripts.get(key);
    return prior ? transcriptsEquivalent(prior, transcript) : false;
  }

  private fallback(reason: string) {
    if (this.fallbackSent || this.state === "closed") return;
    this.fallbackSent = true;
    this.cleanup();
    this.setState("fallback", reason);
    this.callbacks.onFallback?.(reason);
  }

  private cleanup() {
    this.channel?.close();
    this.peer?.close();
    for (const track of this.microphone?.getTracks() ?? []) track.stop();
    this.channel = null;
    this.peer = null;
    this.microphone = null;
    this.activeResponses.clear();
  }

  private setState(state: ActorConnectionState, detail?: string) {
    this.state = state;
    this.callbacks.onStateChange?.(state, detail);
  }
}
