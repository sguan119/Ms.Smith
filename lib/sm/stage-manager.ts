import type { StoreApi } from "zustand/vanilla";

import type { Bench } from "@/lib/benches/contract";
import { benchRegistry } from "@/lib/benches/registry";
import { boardSnapshot, type BoardStore } from "@/lib/board/store";
import type { BoardCatalog } from "@/lib/board/types";
import {
  type ConversationEntry,
  type DirectorResponse,
  type DirectorResponseLanguage,
  type DirectorRoundRequest,
  type PredictionRecord,
  type SemanticEvent,
  type ToolResult,
} from "@/lib/director/types";
import {
  ACTOR_TOOL_NAMES,
  parseToolArguments,
  type DirectorToolName,
} from "@/lib/director/tools";
import {
  shouldTriggerDirector,
  trimDirectorContext,
  triggerFingerprint,
  type TriggerEvent,
} from "@/lib/director/triggers";
import { enforceLessonScope } from "@/lib/director/response-contracts";
import { learnerCopy } from "@/lib/i18n/learner-copy";
import { declaresLessonCompletion } from "@/lib/i18n/lesson-completion";
import type {
  JsonValue,
  LessonPack,
  PlannedAction,
} from "@/lib/lesson/types";

import type {
  ExecutionRecord,
  RecipeRecord,
  StageManagerError,
  StageManagerSnapshot,
} from "./types";

export type ToolSource = "director" | "actor";

export const DEMO_OPENING_LINE =
  learnerCopy("en").demoOpening;
export const NORMAL_OPENING_LINE =
  "Today's goal: first find a learning rate that clearly converges in a round bowl, then compare why the same eta oscillates in a canyon.";
const VOICE_DEMO_START_OVER_TAIL_MS = 8_000;
const MAX_DIRECTOR_ROUNDS = 7;
const MAX_TRANSITION_REPAIR_ROUNDS = 3;

function requestsDemoStartOver(text: string): boolean {
  return [
    /(?:start|begin|restart|learn).*(?:beginning|basics|top|scratch)|cover the basics|go back to (?:the )?(?:beginning|start|top)/i,
    /(?:从头|重头|重新|从(?:课程)?第(?:一|1)[步部]|从基础|从开头)(?:开始)?(?:学习?|讲|上课|课程)?|课程.{0,4}第(?:一|1)[步部].{0,4}开始/,
    /(?:empezar|comenzar|reiniciar).*(?:principio|cero|básic)/i,
    /(?:commencer|reprendre|repartir).*(?:début|zéro|bases?)/i,
    /(?:von vorne|von anfang|neu beginnen)/i,
    /(?:最初|初め|一から).*(?:始|学)/,
    /(?:처음부터|기초부터|처음으로).*(?:시작|배우)/,
  ].some((pattern) => pattern.test(text));
}

function isDemoStartOverVoiceTail(text: string): boolean {
  return (
    requestsDemoStartOver(text) ||
    /hackathon.*(?:flow|process|流程|过程)|(?:flow|process|流程|过程).*hackathon/i.test(
      text,
    )
  );
}

export type DirectorClient = (
  request: DirectorRoundRequest,
) => Promise<DirectorResponse>;
export type VoiceTranscriptDisposition =
  | "accepted"
  | "handled"
  | "suppressed";
export type VoiceTranscriptSubmission =
  | VoiceTranscriptDisposition
  | Promise<VoiceTranscriptDisposition>;
export type ConclusionInjectionOptions = {
  interruptible?: boolean;
};

export type StageManagerOptions = {
  pack: LessonPack;
  catalog: BoardCatalog;
  boardStore: StoreApi<BoardStore>;
  callDirector: DirectorClient;
  now?: () => number;
  injectConclusion?: (
    text: string,
    options?: ConclusionInjectionOptions,
  ) => void;
  restored?: StageManagerSnapshot;
  mode?: "normal" | "demo" | "test";
};

type Listener = () => void;

type PendingVoiceTranscript = {
  text: string;
  responseLanguage: DirectorResponseLanguage;
  receivedAt: number;
  resolve: (disposition: VoiceTranscriptDisposition) => void;
};

function asJson(value: unknown): JsonValue {
  return JSON.parse(JSON.stringify(value)) as JsonValue;
}

export class StageManager {
  private readonly pack: LessonPack;
  private readonly catalog: BoardCatalog;
  private readonly boardStore: StoreApi<BoardStore>;
  private readonly callDirector: DirectorClient;
  private readonly now: () => number;
  private readonly injectConclusion: (
    text: string,
    options?: ConclusionInjectionOptions,
  ) => void;
  private readonly mode: "normal" | "demo" | "test";
  private readonly benches = new Map<string, Bench>();
  private readonly listeners = new Set<Listener>();
  private inFlight = false;
  private lastFingerprint: string | undefined;
  private responseLanguage: DirectorResponseLanguage = "en";
  private voiceDemoStartOverTailUntil: number | undefined;
  private pendingDemoStartOverActorTranscript = false;
  private pendingVoiceTranscripts: PendingVoiceTranscript[] = [];
  private validatedLessonEntryPreset:
    | { benchId: string; presetId: string }
    | undefined;

  private state: StageManagerSnapshot;
  readonly executionTrace: string[] = [];

  constructor(options: StageManagerOptions) {
    this.pack = options.pack;
    this.catalog = options.catalog;
    this.boardStore = options.boardStore;
    this.callDirector = options.callDirector;
    this.now = options.now ?? Date.now;
    this.injectConclusion = options.injectConclusion ?? (() => undefined);
    this.mode = options.mode ?? "normal";
    this.state =
      (options.restored
        ? {
            ...options.restored,
            executionHistory: options.restored.executionHistory ?? [],
            directorInputs: options.restored.directorInputs ?? [],
            directorFallback: options.restored.directorFallback ?? null,
            demoShortcutActive:
              options.restored.demoShortcutActive ?? this.mode === "demo",
            demoOpeningStarted:
              options.restored.demoOpeningStarted ??
              options.restored.demoOpeningDelivered ??
              false,
            demoOpeningDelivered:
              options.restored.demoOpeningDelivered ?? false,
            lessonComplete: options.restored.lessonComplete ?? false,
            realtimeNetworkCalls: options.restored.realtimeNetworkCalls ?? 0,
          }
        :
      ({
        currentBeatId: this.pack.plan[0].id,
        declaredBenches: Object.fromEntries(
          this.pack.benches.map((bench) => [bench.id, bench.initialState]),
        ),
        predictions: [],
        recipes: [],
        conversation: [],
        semanticEvents: [],
        errors: [],
        executionHistory: [],
        directorInputs: [],
        directorFallback: null,
        recipeSequence: 1,
        channel: "text",
        demoShortcutActive: this.mode === "demo",
        demoOpeningStarted: false,
        demoOpeningDelivered: false,
        lessonComplete: false,
        realtimeNetworkCalls: 0,
      } satisfies StageManagerSnapshot));
  }

  subscribe(listener: Listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private changed() {
    this.listeners.forEach((listener) => listener());
  }

  private recordExecution(record: Omit<ExecutionRecord, "timestamp">) {
    this.state = {
      ...this.state,
      executionHistory: [
        ...this.state.executionHistory,
        { ...record, timestamp: this.now() },
      ].slice(-120),
    };
  }

  getMode() {
    return this.mode;
  }

  getSnapshot(): StageManagerSnapshot {
    return structuredClone(this.state);
  }

  setChannel(channel: StageManagerSnapshot["channel"]) {
    if (channel !== "voice") {
      this.voiceDemoStartOverTailUntil = undefined;
      this.clearPendingVoiceTranscripts();
    }
    this.state = {
      ...this.state,
      channel,
      ...(channel === "voice"
        ? {
            errors: this.state.errors.filter(
              (error) => !error.message.startsWith("Voice fallback:"),
            ),
          }
        : {}),
    };
    this.changed();
  }

  setResponseLanguage(language: DirectorResponseLanguage) {
    this.responseLanguage = language;
  }

  startDemoOpening(
    responseLanguage: DirectorResponseLanguage = this.responseLanguage,
  ): boolean {
    if (this.mode !== "demo" || this.state.demoOpeningStarted) return false;
    this.responseLanguage = responseLanguage;
    const opening = learnerCopy(responseLanguage).demoOpening;
    const timestamp = this.now();
    this.state = {
      ...this.state,
      demoShortcutActive: true,
      demoOpeningStarted: true,
      conversation: [
        ...this.state.conversation,
        { role: "actor", text: opening, timestamp },
      ],
    };
    this.recordExecution({
      kind: "demo",
      name: "demo-opening",
      source: "director",
      status: "recorded",
      detail: "Pre-cached first Director round entered Stage Manager validation.",
    });
    this.changed();
    return true;
  }

  completeDemoOpening(): boolean {
    if (
      this.mode !== "demo" ||
      !this.state.demoOpeningStarted ||
      this.state.demoOpeningDelivered ||
      !this.state.demoShortcutActive
    ) {
      return false;
    }
    this.state = {
      ...this.state,
      demoOpeningDelivered: true,
    };
    const boardResult = this.executeTool(
      "board_add",
      { elementId: "quadratic-optimizer" },
      "director",
    );
    const presetResult = this.executeTool(
      "bench_preset",
      { benchId: "quadratic-optimizer", presetId: "round-bowl" },
      "director",
    );
    this.changed();
    return boardResult.ok && presetResult.ok;
  }

  startNormalOpening(): boolean {
    if (this.mode !== "normal" || this.state.conversation.length > 0) {
      return false;
    }
    const timestamp = this.now();
    this.state = {
      ...this.state,
      conversation: [
        ...this.state.conversation,
        { role: "actor", text: NORMAL_OPENING_LINE, timestamp },
      ],
    };
    this.recordExecution({
      kind: "opening",
      name: "normal-opening",
      source: "director",
      status: "recorded",
      detail: `Introduced the objectives for ${this.pack.plan[0].id}.`,
    });
    const boardResult = this.executeTool(
      "board_add",
      { elementId: "quadratic-optimizer" },
      "director",
    );
    const presetResult = this.executeTool(
      "bench_preset",
      { benchId: "quadratic-optimizer", presetId: "round-bowl" },
      "director",
    );
    this.changed();
    return boardResult.ok && presetResult.ok;
  }

  recordRealtimeNetworkCall() {
    if (this.mode === "test") {
      this.logError("test isolation rejected a real Realtime network call");
      return;
    }
    this.state = {
      ...this.state,
      realtimeNetworkCalls: this.state.realtimeNetworkCalls + 1,
    };
    this.changed();
  }

  degradeToText(reason: string) {
    if (this.state.channel === "fallback") return;
    this.clearPendingVoiceTranscripts();
    const timestamp = this.now();
    const message = learnerCopy(this.responseLanguage).voiceFallbackMessage;
    this.state = {
      ...this.state,
      channel: "fallback",
      conversation: [
        ...this.state.conversation,
        {
          role: "system",
          text: message,
          timestamp,
        },
      ],
      errors: [
        ...this.state.errors,
        { message: `Voice fallback: ${reason}`, timestamp },
      ],
    };
    this.recordExecution({
      kind: "fallback",
      name: "voice-to-text",
      source: "stage-manager",
      status: "recorded",
      detail: reason,
    });
    this.changed();
  }

  registerBench(benchId: string, bench: Bench) {
    if (!this.pack.benches.some((item) => item.id === benchId)) {
      this.logError(`unknown bench registration: ${benchId}`);
      return;
    }
    this.benches.set(benchId, bench);
    const declared = this.state.declaredBenches[benchId];
    if (declared) bench.setState(declared);
  }

  addSemanticEvent(event: SemanticEvent) {
    if (
      event.type === "raw-pointer" ||
      event.type === "pointermove" ||
      event.type === "drag-eta"
    ) {
      return;
    }
    this.state = {
      ...this.state,
      semanticEvents: [...this.state.semanticEvents, event].slice(-40),
    };
    this.changed();
  }

  recordChallengePrediction(challengeId: string, optionIndex: number): boolean {
    const challenge = this.pack.assets.challenges.find(
      (item) => item.id === challengeId,
    );
    const option = challenge?.prediction.options[optionIndex];
    if (!challenge || !option) {
      this.logError(`invalid challenge prediction: ${challengeId}/${optionIndex}`);
      return false;
    }
    const boardedChallenge = this.boardStore
      .getState()
      .boards.flatMap((board) => board.elements)
      .find(
        (element) =>
          element.type === "challenge" && element.elementId === challengeId,
    );
    if (
      boardedChallenge?.type === "challenge" &&
      (boardedChallenge.verdictResult === "pass" ||
        (boardedChallenge.attemptsUsed ?? 0) >= 3)
    ) {
      this.recordExecution({
        kind: "prediction",
        name: challengeId,
        source: "student",
        status: "rejected",
        detail: "challenge submissions are closed",
      });
      this.changed();
      return false;
    }
    this.boardStore
      .getState()
      .setChallengePrediction(challengeId, optionIndex);
    const prediction: PredictionRecord = {
      source: "challenge",
      text: option.text,
      timestamp: this.now(),
      challengeId,
      optionIndex,
      misconceptionId: option.misconceptionId,
    };
    this.state = {
      ...this.state,
      predictions: [...this.state.predictions, prediction],
      semanticEvents: [
        ...this.state.semanticEvents,
        {
          type: "challenge-prediction",
          message: `Prediction selected for ${challengeId}: ${option.text}`,
          timestamp: prediction.timestamp,
          data: {
            challengeId,
            optionIndex,
            misconceptionId: option.misconceptionId,
          },
        },
      ],
    };
    this.recordExecution({
      kind: "prediction",
      name: challengeId,
      source: "student",
      status: "recorded",
      detail: `option ${optionIndex}; misconception=${option.misconceptionId ?? "none"}`,
    });
    this.changed();
    return true;
  }

  evaluateChallenge(challengeId: string): "pass" | "fail" | null {
    const challenge = this.pack.assets.challenges.find(
      (item) => item.id === challengeId,
    );
    if (!challenge) {
      this.logError(`unknown challenge: ${challengeId}`);
      return null;
    }
    const boardedChallenge = this.boardStore
      .getState()
      .boards.flatMap((board) => board.elements)
      .find(
        (element) =>
          element.type === "challenge" && element.elementId === challengeId,
    );
    if (
      boardedChallenge?.type === "challenge" &&
      (boardedChallenge.verdictResult === "pass" ||
        (boardedChallenge.attemptsUsed ?? 0) >= 3)
    ) {
      this.recordExecution({
        kind: "verdict",
        name: challengeId,
        source: "stage-manager",
        status: "rejected",
        detail: "challenge submissions are closed; directorCalls=0",
      });
      this.changed();
      return null;
    }
    const bench = this.benches.get(challenge.benchId);
    const benchRef = this.pack.benches.find(
      (item) => item.id === challenge.benchId,
    );
    const registration = benchRef ? benchRegistry[benchRef.component] : undefined;
    const predicate =
      bench?.predicates[challenge.verdict.predicateId] ??
      registration?.predicates[challenge.verdict.predicateId];
    if (!predicate) {
      this.logError(`unknown challenge predicate: ${challenge.verdict.predicateId}`);
      return null;
    }
    const snapshot =
      bench?.getState() ?? this.state.declaredBenches[challenge.benchId];
    const result = predicate(snapshot) ? "pass" : "fail";
    this.boardStore.getState().setChallengeVerdict(challengeId, result);
    this.addSemanticEvent({
      type: "challenge-verdict",
      message: `${challengeId} verdict: ${result}`,
      timestamp: this.now(),
      data: { challengeId, result },
    });
    this.recordExecution({
      kind: "verdict",
      name: challengeId,
      source: "stage-manager",
      status: "recorded",
      detail: `${result}; predicate=${challenge.verdict.predicateId}; directorCalls=0`,
    });
    this.changed();
    return result;
  }

  evaluateVisibleChallenges(benchId: string): string[] {
    const visibleSelected = this.boardStore
      .getState()
      .boards.flatMap((board) => board.elements)
      .filter(
        (
          element,
        ): element is Extract<typeof element, { type: "challenge" }> =>
          element.type === "challenge" &&
          element.benchId === benchId &&
          element.selectedOption !== undefined &&
          element.verdictResult === undefined,
      );
    const evaluated: string[] = [];
    for (const challenge of visibleSelected) {
      if (this.evaluateChallenge(challenge.elementId)) {
        evaluated.push(challenge.elementId);
      }
    }
    return evaluated;
  }

  async submitText(
    text: string,
    responseLanguage: DirectorResponseLanguage = "en",
  ): Promise<void> {
    this.responseLanguage = responseLanguage;
    const accepted = this.acceptStudentInput(text, responseLanguage);
    if (accepted.disposition === "accepted") {
      await this.handleTrigger({
        type: "student-input",
        text: accepted.text,
      });
    }
  }

  submitVoiceTranscript(
    text: string,
    responseLanguage: DirectorResponseLanguage = "en",
  ): VoiceTranscriptSubmission {
    if (this.state.channel !== "voice" || this.state.lessonComplete) {
      return "suppressed";
    }
    this.responseLanguage = responseLanguage;
    const receivedAt = this.now();
    if (this.voiceDemoStartOverTailUntil !== undefined) {
      if (
        receivedAt <= this.voiceDemoStartOverTailUntil &&
        isDemoStartOverVoiceTail(text)
      ) {
        return "suppressed";
      }
      if (receivedAt > this.voiceDemoStartOverTailUntil) {
        this.voiceDemoStartOverTailUntil = undefined;
      }
    }
    const demoStartOver =
      this.mode === "demo" &&
      this.state.demoShortcutActive &&
      requestsDemoStartOver(text.trim());
    if (demoStartOver) {
      this.clearPendingVoiceTranscripts();
    } else if (this.inFlight) {
      // Actor waits for this disposition before speaking its acknowledgement.
      // Settle it only after this item owns the next Stage turn.
      return new Promise<VoiceTranscriptDisposition>((resolve) => {
        this.pendingVoiceTranscripts.push({
          text,
          responseLanguage,
          receivedAt,
          resolve,
        });
      });
    }
    return this.startVoiceTranscriptTurn(text, responseLanguage, receivedAt);
  }

  private startVoiceTranscriptTurn(
    text: string,
    responseLanguage: DirectorResponseLanguage,
    receivedAt: number,
  ): VoiceTranscriptDisposition {
    if (this.state.channel !== "voice" || this.state.lessonComplete) {
      return "suppressed";
    }
    const accepted = this.acceptStudentInput(
      text,
      responseLanguage,
      receivedAt,
      "voice",
    );
    if (accepted.disposition === "accepted") {
      const event: TriggerEvent = {
        type: "student-input",
        text: accepted.text,
      };
      if (!this.reserveTrigger(event)) return "suppressed";
      queueMicrotask(() => {
        void this.runReservedDirectorTrigger(event, responseLanguage);
      });
    }
    return accepted.disposition;
  }

  private startNextVoiceTranscript() {
    if (
      this.inFlight ||
      this.state.channel !== "voice" ||
      this.state.lessonComplete
    ) {
      if (
        this.state.channel !== "voice" ||
        this.state.lessonComplete
      ) {
        this.clearPendingVoiceTranscripts();
      }
      return;
    }
    const pending = this.pendingVoiceTranscripts.shift();
    if (!pending) return;
    const disposition = this.startVoiceTranscriptTurn(
      pending.text,
      pending.responseLanguage,
      pending.receivedAt,
    );
    pending.resolve(disposition);
    if (disposition !== "accepted") {
      queueMicrotask(() => this.startNextVoiceTranscript());
    }
  }

  private clearPendingVoiceTranscripts() {
    const pending = this.pendingVoiceTranscripts.splice(0);
    for (const transcript of pending) {
      transcript.resolve("suppressed");
    }
  }

  recordActorTranscript(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    const demoStartOverReply =
      learnerCopy(this.responseLanguage).demoStartOver;
    if (
      this.pendingDemoStartOverActorTranscript &&
      trimmed.localeCompare(demoStartOverReply, undefined, {
        sensitivity: "base",
        usage: "search",
      }) === 0
    ) {
      this.pendingDemoStartOverActorTranscript = false;
      return;
    }
    const latest = this.state.conversation.at(-1);
    if (
      latest?.role === "actor" &&
      latest.text.localeCompare(trimmed, undefined, {
        sensitivity: "base",
        usage: "search",
      }) === 0
    ) {
      return;
    }
    this.state = {
      ...this.state,
      conversation: [
        ...this.state.conversation,
        { role: "actor", text: trimmed, timestamp: this.now() },
      ],
    };
    this.changed();
  }

  private acceptStudentInput(
    text: string,
    responseLanguage: DirectorResponseLanguage,
    receivedAt = this.now(),
    source: "text" | "voice" = "text",
  ):
    | { disposition: "accepted"; text: string }
    | { disposition: "handled" | "suppressed" } {
    const trimmed = text.trim();
    if (!trimmed) return { disposition: "suppressed" };
    this.state = {
      ...this.state,
      conversation: [
        ...this.state.conversation,
        { role: "student", text: trimmed, timestamp: receivedAt },
      ],
    };
    this.changed();
    if (
      this.mode === "demo" &&
      this.state.demoShortcutActive &&
      requestsDemoStartOver(trimmed)
    ) {
      const timestamp = this.now();
      const demoStartOverReply =
        learnerCopy(responseLanguage).demoStartOver;
      if (source === "voice") {
        this.voiceDemoStartOverTailUntil =
          receivedAt + VOICE_DEMO_START_OVER_TAIL_MS;
      }
      this.state = {
        ...this.state,
        demoShortcutActive: false,
        demoOpeningDelivered: true,
        currentBeatId: this.pack.plan[0].id,
        conversation: [
          ...this.state.conversation,
          {
            role: "actor",
            text: demoStartOverReply,
            timestamp,
          },
        ],
      };
      this.recordExecution({
        kind: "demo",
        name: "demo-shortcut-exit",
        source: "stage-manager",
        status: "applied",
        detail: `Returned to ${this.pack.plan[0].id}; hackathon opening is not repeated.`,
      });
      this.pendingDemoStartOverActorTranscript = source === "voice";
      this.injectConclusion(demoStartOverReply, {
        interruptible: false,
      });
      this.changed();
      return { disposition: "handled" };
    }
    return { disposition: "accepted", text: trimmed };
  }

  async handleTrigger(event: TriggerEvent): Promise<boolean> {
    if (!this.reserveTrigger(event)) return false;
    return this.runReservedDirectorTrigger(event, this.responseLanguage);
  }

  private reserveTrigger(event: TriggerEvent) {
    if (
      !shouldTriggerDirector(event, {
        inFlight: this.inFlight,
        lastFingerprint: this.lastFingerprint,
      })
    ) {
      return false;
    }
    this.inFlight = true;
    this.lastFingerprint = triggerFingerprint(event);
    this.changed();
    return true;
  }

  private async runReservedDirectorTrigger(
    trigger: TriggerEvent,
    responseLanguage: DirectorResponseLanguage,
  ): Promise<boolean> {
    try {
      await this.runDirectorLoop(trigger, responseLanguage);
      return true;
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      const timestamp = this.now();
      const message =
        learnerCopy(responseLanguage).directorFallbackMessage;
      this.state = {
        ...this.state,
        directorFallback: { timestamp, message },
        conversation: [
          ...this.state.conversation,
          { role: "system", text: message, timestamp },
        ],
      };
      this.recordExecution({
        kind: "fallback",
        name: "director-unavailable",
        source: "stage-manager",
        status: "recorded",
        detail,
      });
      return false;
    } finally {
      this.inFlight = false;
      this.changed();
      // Conclusions are injected before this point, so the next accepted
      // transcript queues its acknowledgement behind the prior conclusion.
      queueMicrotask(() => this.startNextVoiceTranscript());
    }
  }

  isDirectorInFlight() {
    return this.inFlight;
  }

  private context(responseLanguage: DirectorResponseLanguage) {
    const benches: Record<string, JsonValue> = {};
    for (const benchRef of this.pack.benches) {
      const runtime = this.benches.get(benchRef.id)?.getState();
      benches[benchRef.id] = asJson(
        runtime ?? this.state.declaredBenches[benchRef.id],
      );
    }
    return trimDirectorContext({
      lessonId: this.pack.id,
      currentBeatId: this.state.currentBeatId,
      board: asJson(boardSnapshot(this.boardStore.getState())),
      benches,
      responseLanguage,
      semanticEvents: this.state.semanticEvents,
      conversation: this.state.conversation,
      predictions: this.state.predictions,
    });
  }

  private lessonEntryActionSatisfied(action: PlannedAction) {
    if (action.do === "add") {
      return this.boardStore
        .getState()
        .boards.some((board) =>
          board.elements.some((element) => element.elementId === action.id),
        );
    }
    const benchRef = this.pack.benches.find(
      (bench) => bench.id === action.benchId,
    );
    const preset = benchRef?.presets.find(
      (item) => item.id === action.presetId,
    );
    const declared = this.state.declaredBenches[action.benchId] as
      | Record<string, unknown>
      | undefined;
    const patch = preset?.patch as Record<string, unknown> | undefined;
    return (
      Boolean(declared && patch) &&
      Object.entries(patch ?? {}).every(
        ([key, value]) =>
          JSON.stringify(declared?.[key]) === JSON.stringify(value),
      )
    );
  }

  private lessonEntryActionKey(action: PlannedAction) {
    return action.do === "add"
      ? `add:${action.id}`
      : `preset:${action.benchId}:${action.presetId}`;
  }

  private matchesLessonEntryActionCall(
    call: DirectorResponse["toolCalls"][number],
    action: PlannedAction,
  ) {
    if (typeof call.arguments !== "object" || call.arguments === null) {
      return false;
    }
    const arguments_ = call.arguments as Record<string, unknown>;
    return action.do === "add"
      ? call.name === "board_add" && arguments_.elementId === action.id
      : call.name === "bench_preset" &&
          arguments_.benchId === action.benchId &&
          arguments_.presetId === action.presetId;
  }

  private lessonEntryToolCall(
    action: PlannedAction,
  ): {
    name: "board_add" | "bench_preset";
    arguments: Record<string, JsonValue>;
  } {
    return action.do === "add"
      ? {
          name: "board_add" as const,
          arguments: { elementId: action.id },
        }
      : {
          name: "bench_preset" as const,
          arguments: {
            benchId: action.benchId,
            presetId: action.presetId,
          },
        };
  }

  private executeDirectorToolCall(
    call: DirectorResponse["toolCalls"][number],
    validatedEntryActions: PlannedAction[],
  ) {
    const matchingEntryActions = validatedEntryActions.filter((action) =>
      this.matchesLessonEntryActionCall(call, action),
    );
    const validatedEntryPreset = matchingEntryActions.find(
      (action) => action.do === "preset",
    );
    this.validatedLessonEntryPreset =
      validatedEntryPreset?.do === "preset"
        ? {
            benchId: validatedEntryPreset.benchId,
            presetId: validatedEntryPreset.presetId,
          }
        : undefined;
    let result: ReturnType<StageManager["executeTool"]>;
    try {
      result = this.executeTool(call.name, call.arguments, "director");
    } finally {
      this.validatedLessonEntryPreset = undefined;
    }
    return { matchingEntryActions, result };
  }

  private async runDirectorLoop(
    trigger: TriggerEvent,
    responseLanguage: DirectorResponseLanguage,
  ) {
    const priorResponses: DirectorResponse[] = [];
    let toolResults: ToolResult[] = [];
    let transitionRepair:
      | {
          targetBeatId: string;
          entryActions: PlannedAction[];
          completedEntryActionKeys: Set<string>;
          repairRounds: number;
        }
      | undefined;
    for (let round = 0; round < MAX_DIRECTOR_ROUNDS; round += 1) {
      const context = this.context(responseLanguage);
      const serializedContext = JSON.stringify(context);
      const inputRecord = {
        timestamp: this.now(),
        currentBeatId: context.currentBeatId,
        semanticSummary: context.semanticEvents.map((item) => item.message),
        containsRawPointerEvents:
          serializedContext.includes("raw-pointer") ||
          serializedContext.includes("pointermove") ||
          serializedContext.includes("drag-eta"),
      };
      this.state = {
        ...this.state,
        directorInputs: [...this.state.directorInputs, inputRecord].slice(-20),
        directorFallback: null,
      };
      this.recordExecution({
        kind: "director-input",
        name: `round-${round + 1}`,
        source: "stage-manager",
        status: "recorded",
        detail: `${inputRecord.semanticSummary.length} semantic summaries; rawPointer=${inputRecord.containsRawPointerEvents}`,
      });
      this.changed();
      const directorResponse = await this.callDirector({
        context,
        ...(trigger.type === "student-input"
          ? { currentStudentInput: trigger.text }
          : {}),
        priorResponses,
        toolResults,
      });
      const response = enforceLessonScope(
        directorResponse,
        trigger.type === "student-input" ? trigger.text : undefined,
        context.responseLanguage,
        context.currentBeatId,
      );
      if (!this.pack.plan.some((beat) => beat.id === response.beatId)) {
        this.logError(`invalid Director beat id: ${response.beatId}`);
        return;
      }
      if (
        response.diagnosis &&
        !this.pack.misconceptions.some(
          (item) => item.id === response.diagnosis,
        )
      ) {
        this.logError(
          `Director diagnosis is outside the menu: ${response.diagnosis}`,
        );
        return;
      }
      const targetBeat = this.pack.plan.find(
        (beat) => beat.id === response.beatId,
      );
      const transitionEntryActions =
        response.beatId !== this.state.currentBeatId
          ? (targetBeat?.actions ?? [])
          : [];
      const unsatisfiedEntryActions = transitionEntryActions.filter(
        (action) =>
          !this.lessonEntryActionSatisfied(action) &&
          !(
            transitionRepair?.targetBeatId === response.beatId &&
            transitionRepair.completedEntryActionKeys.has(
              this.lessonEntryActionKey(action),
            )
          ),
      );
      const includesEntryAction = (action: PlannedAction) =>
        response.toolCalls.some((call) =>
          this.matchesLessonEntryActionCall(call, action),
        );
      const missingEntryActions = unsatisfiedEntryActions.filter(
        (action) => !includesEntryAction(action),
      );
      if (transitionRepair) {
        const activeTransitionRepair = transitionRepair;
        const remainingRepairActions = activeTransitionRepair.entryActions.filter(
          (action) =>
            !this.lessonEntryActionSatisfied(action) &&
            !activeTransitionRepair.completedEntryActionKeys.has(
              this.lessonEntryActionKey(action),
            ),
        );
        if (remainingRepairActions.length > 0) {
          activeTransitionRepair.repairRounds += 1;
          priorResponses.push(response);
          toolResults = [];
          const acceptedActionKeys = new Set<string>();
          const successfulActionKeys = new Set<string>();
          const repairBeatAllowed =
            response.beatId === this.state.currentBeatId ||
            response.beatId === activeTransitionRepair.targetBeatId;
          for (const call of response.toolCalls) {
            const action = repairBeatAllowed
              ? remainingRepairActions.find((candidate) => {
                  const key = this.lessonEntryActionKey(candidate);
                  return (
                    !acceptedActionKeys.has(key) &&
                    this.matchesLessonEntryActionCall(call, candidate)
                  );
                })
              : undefined;
            if (!action) {
              toolResults.push({
                callId: call.callId,
                output: {
                  status: "rejected",
                  reason: "not-a-missing-transition-entry-action",
                },
              });
              continue;
            }
            const key = this.lessonEntryActionKey(action);
            acceptedActionKeys.add(key);
            const { result } = this.executeDirectorToolCall(call, [action]);
            toolResults.push({
              callId: call.callId,
              output: result.ok
                ? result.output ?? { status: "applied" }
                : { status: "rejected" },
            });
            if (result.ok) {
              activeTransitionRepair.completedEntryActionKeys.add(key);
              successfulActionKeys.add(key);
            }
          }
          const remainingAfterRound =
            activeTransitionRepair.entryActions.filter(
              (action) =>
                !this.lessonEntryActionSatisfied(action) &&
                !activeTransitionRepair.completedEntryActionKeys.has(
                  this.lessonEntryActionKey(action),
                ),
            );
          const requiredToolCalls = remainingAfterRound.map((action) =>
            this.lessonEntryToolCall(action),
          );
          toolResults.push({
            callId: `stage-manager-transition-repair-${round + 1}`,
            output: {
              status:
                remainingAfterRound.length === 0
                  ? "entry-actions-complete"
                  : "entry-actions-incomplete",
              targetBeatId: activeTransitionRepair.targetBeatId,
              requiredToolCalls,
              requiredEntryActions: asJson(remainingAfterRound),
              instruction:
                remainingAfterRound.length === 0
                  ? "All entry actions are applied. Return the target beat conclusion without repeating tools."
                  : "Continue with only the listed missing entry-action tool calls. Do not repeat completed actions or return conclusions yet.",
            },
          });
          this.recordExecution({
            kind: "director-input",
            name: "transition-repair-progress",
            source: "stage-manager",
            status: "recorded",
            detail: `${successfulActionKeys.size} entry actions applied; ${remainingAfterRound.length} remain for ${activeTransitionRepair.targetBeatId}; conclusions ignored.`,
          });
          this.changed();
          if (
            remainingAfterRound.length > 0 &&
            activeTransitionRepair.repairRounds >=
              MAX_TRANSITION_REPAIR_ROUNDS
          ) {
            throw new Error(
              `Director transition repair exhausted for ${activeTransitionRepair.targetBeatId}`,
            );
          }
          continue;
        }
        if (response.beatId !== activeTransitionRepair.targetBeatId) {
          throw new Error(
            `Director transition repair completed without advancing ${activeTransitionRepair.targetBeatId}`,
          );
        }
      }
      if (missingEntryActions.length > 0) {
        priorResponses.push(response);
        transitionRepair = {
          targetBeatId: response.beatId,
          entryActions: unsatisfiedEntryActions,
          completedEntryActionKeys: new Set(),
          repairRounds: 0,
        };
        const requiredToolCalls = unsatisfiedEntryActions.map((action) =>
          this.lessonEntryToolCall(action),
        );
        toolResults = [
          {
            callId: `stage-manager-transition-repair-${round + 1}`,
            output: {
              status: "rejected",
              reason: "missing-required-entry-actions",
              targetBeatId: response.beatId,
              requiredToolCall: requiredToolCalls[0],
              requiredToolCalls,
              requiredEntryActions: asJson(unsatisfiedEntryActions),
              instruction:
                "Perform only the listed missing entry actions across at most three tool rounds before advancing. Do not repeat completed actions or return conclusions yet.",
            },
          },
        ];
        this.recordExecution({
          kind: "director-input",
          name: "transition-repair",
          source: "stage-manager",
          status: "recorded",
          detail: `Requested ${unsatisfiedEntryActions.length} entry actions before ${response.beatId}; no tools or conclusions from the rejected response were applied.`,
        });
        this.changed();
        continue;
      }
      priorResponses.push(response);
      toolResults = [];
      let allToolsApplied = true;
      const validatedEntryActions =
        transitionEntryActions.length > 0
          ? transitionEntryActions
          : transitionRepair &&
              response.beatId === this.state.currentBeatId
            ? transitionRepair.entryActions
            : [];
      const fulfilledEntryActionKeys = new Set(
        validatedEntryActions
          .filter(
            (action) =>
              this.lessonEntryActionSatisfied(action) ||
              transitionRepair?.completedEntryActionKeys.has(
                this.lessonEntryActionKey(action),
              ),
          )
          .map((action) => this.lessonEntryActionKey(action)),
      );
      for (const call of response.toolCalls) {
        const matchingEntryActions = validatedEntryActions.filter((action) =>
          this.matchesLessonEntryActionCall(call, action),
        );
        const validatedEntryPreset = matchingEntryActions.find(
          (action) =>
            action.do === "preset",
        );
        this.validatedLessonEntryPreset =
          validatedEntryPreset?.do === "preset"
            ? {
                benchId: validatedEntryPreset.benchId,
                presetId: validatedEntryPreset.presetId,
              }
            : undefined;
        let result: ReturnType<StageManager["executeTool"]>;
        try {
          result = this.executeTool(call.name, call.arguments, "director");
        } finally {
          this.validatedLessonEntryPreset = undefined;
        }
        toolResults.push({
          callId: call.callId,
          output: result.ok
            ? result.output ?? { status: "applied" }
            : { status: "rejected" },
        });
        if (!result.ok) {
          allToolsApplied = false;
        } else {
          for (const action of matchingEntryActions) {
            const key = this.lessonEntryActionKey(action);
            fulfilledEntryActionKeys.add(key);
            transitionRepair?.completedEntryActionKeys.add(key);
          }
        }
      }
      if (response.toolCalls.some((call) => call.name === "bench_read")) {
        continue;
      }

      if (!allToolsApplied) {
        this.logError(
          `Director beat ${response.beatId} not advanced because one or more tool calls were rejected`,
        );
        return;
      }

      if (
        response.beatId !== this.state.currentBeatId &&
        (targetBeat?.actions ?? []).some(
          (action) =>
            !fulfilledEntryActionKeys.has(
              this.lessonEntryActionKey(action),
            ),
        )
      ) {
        this.logError(
          `Director beat ${response.beatId} not advanced: one or more required entry actions were not applied`,
        );
        return;
      }

      const finalBeatId = this.pack.plan.at(-1)?.id;
      const completesLesson =
        response.beatId === finalBeatId &&
        response.conclusions.some((conclusion) =>
          declaresLessonCompletion(
            conclusion,
            context.responseLanguage,
          ),
        );
      this.state = {
        ...this.state,
        currentBeatId: response.beatId,
        lessonComplete: this.state.lessonComplete || completesLesson,
        errors: this.state.errors.filter(
          (error) =>
            !error.message.startsWith("Director beat ") &&
            !error.message.startsWith("Director unavailable:"),
        ),
      };
      if (completesLesson) {
        this.clearPendingVoiceTranscripts();
      }
      if (transitionRepair?.targetBeatId === response.beatId) {
        transitionRepair = undefined;
      }

      if (response.confirmedPrediction) {
        const timestamp = this.now();
        const previous = this.state.predictions.at(-1);
        const normalize = (text: string) =>
          text.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
        const previousText =
          previous?.source === "assertion" ? normalize(previous.text) : "";
        const nextText = normalize(response.confirmedPrediction);
        const relatedText =
          previousText.length > 0 &&
          nextText.length > 0 &&
          (previousText.includes(nextText) || nextText.includes(previousText));
        const sameDiagnosedTurn =
          previous?.source === "assertion" &&
          Boolean(response.diagnosis) &&
          previous.misconceptionId === response.diagnosis &&
          timestamp - previous.timestamp <= 20_000;
        const coalesce = relatedText || sameDiagnosedTurn;
        const prediction: PredictionRecord = {
          source: "assertion",
          text:
            coalesce && previous
              ? previous.text.length >= response.confirmedPrediction.length
                ? previous.text
                : response.confirmedPrediction
              : response.confirmedPrediction,
          timestamp,
          ...(response.diagnosis
            ? { misconceptionId: response.diagnosis }
            : {}),
        };
        this.state = {
          ...this.state,
          predictions: coalesce
            ? [...this.state.predictions.slice(0, -1), prediction]
            : [...this.state.predictions, prediction],
        };
        this.recordExecution({
          kind: "prediction",
          name: "confirmed-assertion",
          source: "director",
          status: "recorded",
          detail: `${response.confirmedPrediction}; misconception=${response.diagnosis ?? "none"}`,
        });
      }
      for (const conclusion of response.conclusions) {
        this.executionTrace.push(`conclusion:${conclusion}`);
        this.injectConclusion(conclusion);
        const entry: ConversationEntry = {
          role: "director",
          text: conclusion,
          timestamp: this.now(),
        };
        this.state = {
          ...this.state,
          conversation: [...this.state.conversation, entry],
        };
      }
      this.changed();
      if (response.conclusions.length === 0 && response.toolCalls.length > 0) {
        // A round that emits tool calls carries no text, so returning here
        // would rearrange the board and change the bench without the learner
        // being told anything. Spend one more round letting the Director say
        // what it just did; the five-round cap still bounds the turn.
        continue;
      }
      return;
    }
    throw new Error("Director loop exhausted its bounded round budget");
  }

  executeTool(
    name: string,
    input: unknown,
    source: ToolSource = "director",
  ): { ok: boolean; output?: JsonValue } {
    if (
      source === "actor" &&
      !ACTOR_TOOL_NAMES.includes(
        name as (typeof ACTOR_TOOL_NAMES)[number],
      )
    ) {
      this.logError(`unauthorized Actor tool: ${name}`);
      this.recordExecution({
        kind: "tool",
        name,
        source: "actor",
        status: "rejected",
        detail: "Actor permission boundary",
      });
      this.changed();
      return { ok: false };
    }
    const parsed = parseToolArguments(name, input);
    if (!parsed.success) {
      this.logError(`illegal tool call ${name}: ${parsed.error}`);
      this.recordExecution({
        kind: "tool",
        name,
        source,
        status: "rejected",
        detail: parsed.error,
      });
      this.changed();
      return { ok: false };
    }
    const args = parsed.data as Record<string, unknown>;
    const board = this.boardStore.getState();
    const trace = () => {
      this.executionTrace.push(`tool:${name}`);
      this.recordExecution({
        kind: "tool",
        name,
        source,
        status: "applied",
        detail: JSON.stringify(args),
      });
      this.changed();
    };

    switch (name as DirectorToolName) {
      case "board_add": {
        const elementId = args.elementId as string;
        const entry = this.catalog.entries.get(elementId);
        if (!entry) {
          this.logError(`unknown element reference: ${elementId}`);
          return { ok: false };
        }
        if (
          entry.type === "challenge" &&
          board.boards.some((item) =>
            item.elements.some((element) => element.elementId === elementId),
          )
        ) {
          this.recordExecution({
            kind: "tool",
            name,
            source,
            status: "rejected",
            detail: `challenge already boarded: ${elementId}`,
          });
          this.changed();
          return { ok: false };
        }
        const before = board.appendLog.length;
        board.boardAdd(elementId);
        if (this.boardStore.getState().appendLog.length === before) return { ok: false };
        trace();
        return { ok: true };
      }
      case "board_highlight": {
        if (!this.catalog.entries.has(args.elementId as string)) {
          this.logError(`unknown highlight reference: ${args.elementId}`);
          return { ok: false };
        }
        board.boardHighlight(args.elementId as string, args.part as string | undefined);
        const result = this.boardStore.getState().logs.at(-1);
        if (result?.command === "board_highlight" && result.status === "discarded") {
          this.recordExecution({
            kind: "tool",
            name,
            source,
            status: "rejected",
            detail: result.detail,
          });
          this.changed();
          return { ok: false };
        }
        trace();
        return { ok: true };
      }
      case "board_clear_highlight":
        board.boardClearHighlight();
        trace();
        return { ok: true };
      case "board_break":
        board.boardBreak();
        trace();
        return { ok: true };
      case "erase": {
        const before = board.appendLog.length;
        board.erase(args.elementId as string);
        if (this.boardStore.getState().appendLog.length === before) return { ok: false };
        trace();
        return { ok: true };
      }
      case "expand": {
        board.expand(args.elementId as string);
        const result = this.boardStore.getState().logs.at(-1);
        if (result?.command === "expand" && result.status === "discarded") {
          this.recordExecution({
            kind: "tool",
            name,
            source,
            status: "rejected",
            detail: result.detail,
          });
          this.changed();
          return { ok: false };
        }
        trace();
        return { ok: true };
      }
      case "collapse":
        board.collapse(args.elementId as string | undefined);
        trace();
        return { ok: true };
      case "bench_read": {
        const benchId = args.benchId as string;
        if (!this.pack.benches.some((item) => item.id === benchId)) {
          this.logError(`unknown bench reference: ${benchId}`);
          return { ok: false };
        }
        const transient = this.benches.get(benchId)?.getState();
        trace();
        return {
          ok: true,
          output: asJson({
            declared: this.state.declaredBenches[benchId],
            transient: transient ?? null,
          }),
        };
      }
      case "bench_preset": {
        const benchId = args.benchId as string;
        const presetId = args.presetId as string;
        const benchRef = this.pack.benches.find((item) => item.id === benchId);
        const preset = benchRef?.presets.find((item) => item.id === presetId);
        if (!benchRef || !preset) {
          this.logError(`unknown bench preset: ${benchId}/${presetId}`);
          return { ok: false };
        }
        const isCounterexamplePreset = this.pack.misconceptions.some(
          (item) =>
            item.counter.benchId === benchId &&
            item.counter.presetId === presetId,
        );
        const isValidatedLessonEntryPreset =
          source === "director" &&
          this.validatedLessonEntryPreset?.benchId === benchId &&
          this.validatedLessonEntryPreset.presetId === presetId;
        if (
          isCounterexamplePreset &&
          this.state.predictions.length === 0 &&
          !isValidatedLessonEntryPreset
        ) {
          this.logError("counterexample rejected: student prediction is required");
          return { ok: false };
        }
        if (!this.validateDirectedEvidence(args)) return { ok: false };
        const registration = benchRegistry[benchRef.component];
        const current = this.state.declaredBenches[benchId] as Record<
          string,
          unknown
        >;
        const next = registration.stateSchema.safeParse({
          ...current,
          ...(preset.patch as Record<string, unknown>),
          running: false,
        });
        if (!next.success) {
          this.logError(`preset produced invalid state: ${benchId}/${presetId}`);
          return { ok: false };
        }
        this.applyBenchState(
          benchId,
          preset.patch,
          asJson(next.data),
          presetId,
          args,
        );
        trace();
        return { ok: true };
      }
      case "bench_set_state": {
        const benchId = args.benchId as string;
        const benchRef = this.pack.benches.find((item) => item.id === benchId);
        if (!benchRef) {
          this.logError(`unknown bench reference: ${benchId}`);
          return { ok: false };
        }
        if (this.state.predictions.length === 0) {
          this.logError("counterexample patch rejected: student prediction is required");
          return { ok: false };
        }
        if (!this.validateDirectedEvidence(args)) return { ok: false };
        const registration = benchRegistry[benchRef.component];
        const patch = registration.patchSchema.safeParse(args.patch);
        const current = this.state.declaredBenches[benchId] as Record<
          string,
          unknown
        >;
        const next = registration.stateSchema.safeParse({
          ...current,
          ...(patch.success ? (patch.data as Record<string, unknown>) : {}),
          running: false,
        });
        if (!patch.success || !next.success) {
          this.logError(`out-of-range bench patch: ${benchId}`);
          return { ok: false };
        }
        this.applyBenchState(
          benchId,
          patch.data,
          asJson(next.data),
          undefined,
          args,
        );
        trace();
        return { ok: true };
      }
    }
  }

  private validateDirectedEvidence(args: Record<string, unknown>): boolean {
    const misconceptionId = args.misconceptionId as string | undefined;
    if (!misconceptionId) return true;
    if (!this.pack.misconceptions.some((item) => item.id === misconceptionId)) {
      this.logError(`Director diagnosis is outside the menu: ${misconceptionId}`);
      return false;
    }
    if (
      !this.state.predictions.some(
        (prediction) => prediction.misconceptionId === misconceptionId,
      )
    ) {
      this.logError(
        `counterexample rejected: matching prediction is required for ${misconceptionId}`,
      );
      return false;
    }
    return true;
  }

  private applyBenchState(
    benchId: string,
    patch: unknown,
    next: JsonValue,
    presetId: string | undefined,
    evidence: Record<string, unknown>,
  ) {
    this.benches.get(benchId)?.setState(patch);
    this.state = {
      ...this.state,
      declaredBenches: {
        ...this.state.declaredBenches,
        [benchId]: next,
      },
    };
    this.boardStore
      .getState()
      .setBenchDeclaredState(benchId, next, presetId);
    if (evidence.misconceptionId && evidence.rationale) {
      const recipe: RecipeRecord = {
        misconceptionId: evidence.misconceptionId as string,
        benchId,
        ...(presetId ? { presetId } : { patch: asJson(patch) }),
        rationale: evidence.rationale as string,
        sequence: this.state.recipeSequence,
        timestamp: this.now(),
      };
      this.state = {
        ...this.state,
        recipes: [...this.state.recipes, recipe],
        recipeSequence: this.state.recipeSequence + 1,
      };
    }
    this.changed();
  }

  private logError(message: string) {
    const error: StageManagerError = { message, timestamp: this.now() };
    this.state = {
      ...this.state,
      errors: [...this.state.errors, error],
    };
    this.changed();
  }
}
