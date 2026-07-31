import { learnerCopy } from "@/lib/i18n/learner-copy";
import type { Brief, JsonValue } from "@/lib/lesson/types";

import { buildActorInstructions } from "./prompt";
import { openAiActorTools, parseActorToolArguments } from "./tools";

export const REALTIME_CALLS_URL =
  "https://api.openai.com/v1/realtime/calls";
export const REALTIME_MODEL = "gpt-realtime";
export const MAX_SDP_ATTEMPTS = 3;
export const MICROPHONE_PERMISSION_TIMEOUT_MS = 10_000;
export const SESSION_UPDATE_TIMEOUT_MS = 10_000;
export const INPUT_SPEECH_QUIET_MS = 600;
export const MAX_VERBATIM_RESPONSE_ATTEMPTS = 2;
export const ACTOR_ACKNOWLEDGEMENT =
  learnerCopy("en").acknowledgement;

export const REALTIME_LANGUAGES = [
  { code: "en", label: "English", instructionName: "English" },
  { code: "zh", label: "中文", instructionName: "Mandarin Chinese" },
  { code: "es", label: "Español", instructionName: "Spanish" },
  { code: "fr", label: "Français", instructionName: "French" },
  { code: "de", label: "Deutsch", instructionName: "German" },
  { code: "ja", label: "日本語", instructionName: "Japanese" },
  { code: "ko", label: "한국어", instructionName: "Korean" },
  { code: "pt", label: "Português", instructionName: "Portuguese" },
] as const;

export type RealtimeLanguage = (typeof REALTIME_LANGUAGES)[number]["code"];
const REALTIME_LANGUAGE_CODES = new Set<string>(
  REALTIME_LANGUAGES.map(({ code }) => code),
);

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

export type RealtimeTraceEntry = {
  timestamp: number;
  direction: "in" | "out" | "local";
  event: string;
  responseId?: string;
  status?: string;
  detail?: string;
};

export type ActorToolResult = {
  ok: boolean;
  output?: JsonValue;
  error?: string;
};

export type StudentTranscriptDisposition =
  | "accepted"
  | "handled"
  | "suppressed";
export type ActorResponseOptions = {
  interruptible?: boolean;
};

export type ActorSessionCallbacks = {
  onStateChange?: (state: ActorConnectionState, detail?: string) => void;
  onCaption?: (caption: CaptionUpdate) => void;
  onStudentTranscript?: (
    text: string,
    responseLanguage?: RealtimeLanguage,
  ) =>
    | StudentTranscriptDisposition
    | void
    | Promise<StudentTranscriptDisposition | void>;
  onActorTool?: (
    name: string,
    arguments_: unknown,
  ) => ActorToolResult | Promise<ActorToolResult>;
  onRemoteStream?: (stream: MediaStream) => void;
  onFallback?: (reason: string) => void;
  onTrace?: (entry: RealtimeTraceEntry) => void;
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
  language?: RealtimeLanguage;
  callbacks?: ActorSessionCallbacks;
  dependencies?: Partial<ActorSessionDependencies>;
};

type Secret = {
  value: string;
  model: string;
};

type PendingActorResponse = {
  itemEvent?: Record<string, unknown>;
  instructions?: string;
  interruptible: boolean;
  expectedText?: string;
  attempt: number;
  transcriptVerified: boolean;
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

function tokenRouteError(payload: unknown, status: number): string {
  const fallback = `HTTP ${status}`;
  if (typeof payload !== "object" || payload === null) return fallback;

  const response = payload as Record<string, unknown>;
  const summary =
    typeof response.error === "string" ? response.error : fallback;
  if (typeof response.detail === "string" && response.detail !== summary) {
    return `${summary}: ${response.detail.slice(0, 240)}`;
  }

  if (typeof response.detail === "object" && response.detail !== null) {
    const upstream = response.detail as Record<string, unknown>;
    const upstreamError =
      typeof upstream.error === "object" && upstream.error !== null
        ? (upstream.error as Record<string, unknown>)
        : undefined;
    const code =
      upstreamError && typeof upstreamError.code === "string"
        ? upstreamError.code
        : undefined;
    const message =
      upstreamError && typeof upstreamError.message === "string"
        ? upstreamError.message
        : undefined;
    const detail = [code, message].filter(Boolean).join(": ");
    if (detail) return `${summary}: ${detail.slice(0, 240)}`;
  }

  return summary;
}

function retryableSdpStatus(status: number): boolean {
  return status === 401 || status === 429 || status >= 500;
}

export function normalizeTranscript(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[−–—]/g, "-")
    .replace(/point/g, ".")
    .replace(/[\s\p{P}\p{S}]+/gu, "");
}

export function transcriptsEquivalent(left: string, right: string): boolean {
  const normalizedLeft = normalizeTranscript(left);
  return (
    normalizedLeft.length > 0 &&
    normalizedLeft === normalizeTranscript(right)
  );
}

function realtimeLanguageName(language: RealtimeLanguage): string {
  return (
    REALTIME_LANGUAGES.find((item) => item.code === language)
      ?.instructionName ?? "English"
  );
}

function transcriptEventLanguage(
  value: unknown,
  fallback: RealtimeLanguage,
): RealtimeLanguage {
  if (!Array.isArray(value)) return fallback;
  for (const candidate of value) {
    const rawCode =
      typeof candidate === "string"
        ? candidate
        : typeof candidate === "object" &&
            candidate !== null &&
            "code" in candidate &&
            typeof candidate.code === "string"
          ? candidate.code
          : "";
    const code = rawCode.trim().toLocaleLowerCase();
    if (REALTIME_LANGUAGE_CODES.has(code)) {
      return code as RealtimeLanguage;
    }
  }
  return fallback;
}

function buildTranscriptionPrompt(
  brief: Brief,
  language: RealtimeLanguage,
): string {
  return [
    `A student is speaking ${realtimeLanguageName(language)} in a live classroom discussion.`,
    `The lesson concerns: ${brief.coreIdea.slice(0, 1_200)}`,
  ].join(" ");
}

function buildTranscriptionKeywords(brief: Brief): string[] {
  const spokenMathSymbols = [
    ["η", "eta"],
    ["λ", "lambda"],
    ["κ", "kappa"],
    ["β", "beta"],
    ["θ", "theta"],
  ] as const;
  const keywords = brief.notation.flatMap(({ symbol, means }) => [
    means.split(":", 1)[0]?.trim(),
    ...spokenMathSymbols
      .filter(([character]) => symbol.includes(character))
      .map(([, name]) => name),
  ]);

  return [...new Set(keywords)].filter(
    (keyword): keyword is string =>
      Boolean(keyword) && !/[<>\r\n]/.test(keyword),
  );
}

export function buildRealtimeSessionUpdate(
  brief: Brief,
  language: RealtimeLanguage = "en",
) {
  return {
    type: "session.update",
    session: {
      type: "realtime",
      model: REALTIME_MODEL,
      instructions: buildActorInstructions(
        brief,
        realtimeLanguageName(language),
      ),
      tools: openAiActorTools,
      tool_choice: "auto",
      output_modalities: ["audio"],
      audio: {
        input: {
          transcription: {
            model: "gpt-transcribe",
            languages: [language],
            prompt: buildTranscriptionPrompt(brief, language),
            keywords: buildTranscriptionKeywords(brief),
          },
          turn_detection: {
            type: "server_vad",
            // A completed transcript must pass through the Stage Manager
            // before the Actor is allowed to answer or interrupt.
            create_response: false,
            interrupt_response: false,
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
  private language: RealtimeLanguage;
  private peer: RTCPeerConnection | null = null;
  private channel: RTCDataChannel | null = null;
  private microphone: MediaStream | null = null;
  private state: ActorConnectionState = "idle";
  private fallbackSent = false;
  private briefInjected = false;
  private activeResponses = new Set<string>();
  private responseQueue: PendingActorResponse[] = [];
  private currentResponse: PendingActorResponse | null = null;
  private responseRequestInFlight = false;
  private interruptionPending = false;
  private pendingToolFollowup = false;
  private followupScheduled = false;
  private callNames = new Map<string, string>();
  private actorTranscript = new Map<string, string>();
  private finalTranscripts = new Map<string, string>();
  private studentItemLanguages = new Map<string, RealtimeLanguage>();
  private activeSpeechItems = new Set<string>();
  private responseQuietTimer: ReturnType<typeof setTimeout> | null = null;
  private sessionUpdated: Promise<void> | null = null;
  private resolveSessionUpdated: (() => void) | null = null;

  constructor(options: ActorSessionOptions) {
    this.brief = options.brief;
    this.language = options.language ?? "en";
    this.callbacks = options.callbacks ?? {};
    this.dependencies = { ...defaultDependencies, ...options.dependencies };
  }

  getState() {
    return this.state;
  }

  isConnected() {
    return this.state === "connected" && this.channel?.readyState === "open";
  }

  setLanguage(language: RealtimeLanguage) {
    if (this.language === language) return;
    this.language = language;
    if (this.isConnected()) {
      this.send(buildRealtimeSessionUpdate(this.brief, this.language));
    }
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
      this.trace({ direction: "local", event: "data_channel.open" });
      this.sessionUpdated = new Promise((resolve) => {
        this.resolveSessionUpdated = resolve;
      });
      this.injectBriefOnce();
      await Promise.race([
        this.sessionUpdated,
        this.dependencies
          .wait(SESSION_UPDATE_TIMEOUT_MS)
          .then(() => {
            throw new Error("Realtime session.update was not acknowledged");
          }),
      ]);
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
    const acknowledgement = learnerCopy(this.language).acknowledgement;
    this.enqueueResponse(
      {
        type: "conversation.item.create",
        item: {
          type: "message",
          role: "user",
          content: [
            { type: "input_text", text: trimmed },
            {
              type: "input_text",
              text: `ACKNOWLEDGEMENT_VERBATIM\n${acknowledgement}`,
            },
          ],
        },
      },
      `Speak exactly this acknowledgement and nothing else:\n${acknowledgement}`,
      false,
      false,
      acknowledgement,
    );
    return true;
  }

  injectConclusion(
    text: string,
    options: ActorResponseOptions = {},
  ): boolean {
    if (!text || !this.isConnected()) return false;
    this.enqueueResponse(
      {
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
      },
      `Speak exactly this conclusion and nothing else:\n${text}`,
      false,
      // Verbatim teaching conclusions must finish before a queued turn's
      // acknowledgement begins.
      options.interruptible ?? false,
      text,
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
      throw new Error(tokenRouteError(payload, response.status));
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
    channel.onerror = () => {
      this.trace({ direction: "local", event: "data_channel.error" });
      this.fallback("Realtime data channel failed");
    };
    channel.onclose = () => {
      this.trace({ direction: "local", event: "data_channel.close" });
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
    this.send(buildRealtimeSessionUpdate(this.brief, this.language));
    this.briefInjected = true;
  }

  private send(event: Record<string, unknown>) {
    if (!this.channel || this.channel.readyState !== "open") {
      throw new Error("Realtime data channel is not open");
    }
    const type = typeof event.type === "string" ? event.type : "unknown";
    this.trace({ direction: "out", event: type });
    this.channel.send(JSON.stringify(event));
  }

  private enqueueResponse(
    itemEvent?: Record<string, unknown>,
    instructions?: string,
    front = false,
    interruptible = true,
    expectedText?: string,
  ) {
    const pending = {
      itemEvent,
      instructions,
      interruptible,
      expectedText,
      attempt: 1,
      transcriptVerified: false,
    };
    if (front) {
      this.responseQueue.unshift(pending);
    } else {
      this.responseQueue.push(pending);
    }
    this.pumpResponseQueue();
  }

  private pumpResponseQueue() {
    if (
      !this.isConnected() ||
      this.responseRequestInFlight ||
      this.activeResponses.size > 0 ||
      this.interruptionPending ||
      this.activeSpeechItems.size > 0 ||
      this.responseQuietTimer !== null
    ) {
      return;
    }
    const pending = this.responseQueue.shift();
    if (!pending) return;

    this.currentResponse = pending;
    this.responseRequestInFlight = true;
    if (pending.itemEvent) this.send(pending.itemEvent);
    this.sendResponseCreate(pending.instructions);
  }

  private sendResponseCreate(instructions?: string) {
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
    this.traceServerEvent(event);

    if (type === "session.updated") {
      this.resolveSessionUpdated?.();
      this.resolveSessionUpdated = null;
      return;
    }

    if (type === "input_audio_buffer.speech_started") {
      const itemId =
        typeof event.item_id === "string" ? event.item_id : "student-latest";
      this.studentItemLanguages.set(itemId, this.language);
      this.activeSpeechItems.add(itemId);
      this.clearResponseQuietTimer();
      return;
    }

    if (type === "input_audio_buffer.speech_stopped") {
      const itemId =
        typeof event.item_id === "string" ? event.item_id : "student-latest";
      this.activeSpeechItems.delete(itemId);
      if (this.activeSpeechItems.size === 0) {
        this.scheduleResponsePumpAfterQuiet();
      }
      return;
    }

    if (type === "response.created") {
      this.responseRequestInFlight = true;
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
      const completedResponse = this.currentResponse;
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
      const status =
        typeof response === "object" &&
        response !== null &&
        "status" in response &&
        typeof response.status === "string"
          ? response.status
          : "";
      if (status === "failed" || status === "incomplete") {
        this.fallback(`Realtime response ${status}`);
        return;
      }
      if (this.activeResponses.size === 0) {
        this.responseRequestInFlight = false;
        this.currentResponse = null;
      }
      if (status === "cancelled") {
        this.interruptionPending = false;
        queueMicrotask(() => this.pumpResponseQueue());
        return;
      }
      if (this.interruptionPending) {
        this.interruptionPending = false;
      }
      if (
        status === "completed" &&
        completedResponse?.expectedText &&
        !completedResponse.transcriptVerified
      ) {
        if (
          completedResponse.attempt <
          MAX_VERBATIM_RESPONSE_ATTEMPTS
        ) {
          this.responseQueue.unshift({
            ...completedResponse,
            itemEvent: undefined,
            attempt: completedResponse.attempt + 1,
            transcriptVerified: false,
          });
          this.scheduleResponsePumpAfterQuiet();
          return;
        }
        this.fallback(
          `Realtime verbatim response was incomplete after ${MAX_VERBATIM_RESPONSE_ATTEMPTS} attempts`,
        );
        return;
      }
      this.scheduleToolFollowup();
      queueMicrotask(() => this.pumpResponseQueue());
      return;
    }

    if (type === "conversation.item.input_audio_transcription.completed") {
      const transcript =
        typeof event.transcript === "string" ? event.transcript.trim() : "";
      const itemId =
        typeof event.item_id === "string" ? event.item_id : "student-latest";
      const responseLanguage = transcriptEventLanguage(
        event.languages,
        this.studentItemLanguages.get(itemId) ?? this.language,
      );
      this.studentItemLanguages.delete(itemId);
      if (transcript && !this.isDuplicateFinal(itemId, transcript)) {
        this.finalTranscripts.set(itemId, transcript);
        this.callbacks.onCaption?.({
          speaker: "student",
          text: transcript,
          final: true,
        });
        this.dispatchStudentTranscript(transcript, responseLanguage);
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
      const expectedText = this.currentResponse?.expectedText;
      const verified =
        !expectedText ||
        (transcript.length > 0 &&
          transcriptsEquivalent(transcript, expectedText));
      if (this.currentResponse && expectedText) {
        this.currentResponse.transcriptVerified = verified;
      }
      if (
        transcript &&
        verified &&
        !this.isDuplicateFinal(key, transcript)
      ) {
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

  private dispatchStudentTranscript(
    transcript: string,
    responseLanguage: RealtimeLanguage,
  ) {
    let result:
      | StudentTranscriptDisposition
      | void
      | Promise<StudentTranscriptDisposition | void>;
    try {
      result = this.callbacks.onStudentTranscript?.(
        transcript,
        responseLanguage,
      );
    } catch (error) {
      this.fallback(`Student transcript handler failed: ${errorMessage(error)}`);
      return;
    }
    if (result instanceof Promise) {
      void result
        .then((disposition) =>
          this.handleStudentDisposition(
            disposition ?? "accepted",
            responseLanguage,
          ),
        )
        .catch((error) =>
          this.fallback(
            `Student transcript handler failed: ${errorMessage(error)}`,
          ),
        );
      return;
    }
    this.handleStudentDisposition(result ?? "accepted", responseLanguage);
  }

  private handleStudentDisposition(
    disposition: StudentTranscriptDisposition,
    responseLanguage: RealtimeLanguage,
  ) {
    if (disposition !== "accepted" || !this.isConnected()) return;
    // With automatic VAD interruption disabled, a semantically accepted turn
    // still interrupts ordinary filler. Protected verbatim conclusions finish.
    if (
      (this.responseRequestInFlight || this.activeResponses.size > 0) &&
      this.currentResponse?.interruptible !== false
    ) {
      this.interruptionPending = true;
      this.send({ type: "response.cancel" });
    }
    const acknowledgement = learnerCopy(responseLanguage).acknowledgement;
    this.enqueueResponse(
      {
        type: "conversation.item.create",
        item: {
          type: "message",
          role: "user",
          content: [
            {
              type: "input_text",
              text: `ACKNOWLEDGEMENT_VERBATIM\n${acknowledgement}`,
            },
          ],
        },
      },
      `Speak exactly this acknowledgement and nothing else:\n${acknowledgement}`,
      false,
      false,
      acknowledgement,
    );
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
        this.enqueueResponse(undefined, undefined, true);
      }
    });
  }

  private scheduleResponsePumpAfterQuiet() {
    this.clearResponseQuietTimer();
    this.responseQuietTimer = setTimeout(() => {
      this.responseQuietTimer = null;
      if (this.activeSpeechItems.size === 0) {
        this.pumpResponseQueue();
      }
    }, INPUT_SPEECH_QUIET_MS);
  }

  private clearResponseQuietTimer() {
    if (this.responseQuietTimer === null) return;
    clearTimeout(this.responseQuietTimer);
    this.responseQuietTimer = null;
  }

  private traceServerEvent(event: RealtimeEvent) {
    const type = event.type ?? "unknown";
    const traced = new Set([
      "session.updated",
      "input_audio_buffer.speech_started",
      "input_audio_buffer.speech_stopped",
      "response.created",
      "response.done",
      "response.output_audio_transcript.delta",
      "response.output_audio_transcript.done",
      "error",
    ]);
    if (!traced.has(type)) return;

    const response =
      typeof event.response === "object" && event.response !== null
        ? event.response
        : undefined;
    const error =
      typeof event.error === "object" && event.error !== null
        ? event.error
        : undefined;
    const status =
      response &&
      "status" in response &&
      typeof response.status === "string"
        ? response.status
        : undefined;
    const responseId =
      response && "id" in response && typeof response.id === "string"
        ? response.id
        : undefined;
    const statusDetails =
      response && "status_details" in response
        ? this.summarizeStatusDetails(response.status_details)
        : undefined;
    const errorCode =
      error && "code" in error && typeof error.code === "string"
        ? error.code
        : undefined;
    this.trace({
      direction: "in",
      event: type,
      ...(responseId ? { responseId } : {}),
      ...(status ? { status } : {}),
      ...(statusDetails
        ? { detail: statusDetails }
        : errorCode
          ? { detail: errorCode }
          : {}),
    });
  }

  private summarizeStatusDetails(value: unknown): string | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const details = value as Record<string, unknown>;
    const summary: Record<string, string> = {};
    for (const key of ["type", "reason"]) {
      if (typeof details[key] === "string") {
        summary[key] = details[key];
      }
    }
    if (typeof details.error === "object" && details.error !== null) {
      const error = details.error as Record<string, unknown>;
      for (const key of ["type", "code"]) {
        if (typeof error[key] === "string") {
          summary[`error.${key}`] = error[key];
        }
      }
    }
    return Object.keys(summary).length > 0 ? JSON.stringify(summary) : undefined;
  }

  private trace(entry: Omit<RealtimeTraceEntry, "timestamp">) {
    const traced = { timestamp: Date.now(), ...entry };
    this.callbacks.onTrace?.(traced);
    if (
      process.env.NODE_ENV !== "production" &&
      typeof window !== "undefined"
    ) {
      const traceWindow = window as typeof window & {
        __msSmithRealtimeTrace?: RealtimeTraceEntry[];
      };
      const next = [...(traceWindow.__msSmithRealtimeTrace ?? []), traced];
      traceWindow.__msSmithRealtimeTrace = next.slice(-250);
    }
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
    this.sessionUpdated = null;
    this.resolveSessionUpdated = null;
    this.channel?.close();
    this.peer?.close();
    for (const track of this.microphone?.getTracks() ?? []) track.stop();
    this.channel = null;
    this.peer = null;
    this.microphone = null;
    this.activeResponses.clear();
    this.responseQueue = [];
    this.currentResponse = null;
    this.responseRequestInFlight = false;
    this.interruptionPending = false;
    this.pendingToolFollowup = false;
    this.followupScheduled = false;
    this.studentItemLanguages.clear();
    this.activeSpeechItems.clear();
    this.clearResponseQuietTimer();
  }

  private setState(state: ActorConnectionState, detail?: string) {
    this.state = state;
    this.callbacks.onStateChange?.(state, detail);
  }
}
