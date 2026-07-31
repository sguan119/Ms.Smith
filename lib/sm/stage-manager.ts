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
import type { JsonValue, LessonPack } from "@/lib/lesson/types";

import type {
  ExecutionRecord,
  RecipeRecord,
  StageManagerError,
  StageManagerSnapshot,
} from "./types";

export type ToolSource = "director" | "actor";

export const DEMO_OPENING_LINE =
  "Hi there! Since this is a hackathon demo and time is limited, let's start straight from the bench and see how the learning rate changes the training trajectory. You can interrupt me at any time; and if you'd rather learn from the beginning, I'll start from the top of the course right away.";
export const NORMAL_OPENING_LINE =
  "Today's goal: first find a learning rate that clearly converges in a round bowl, then compare why the same eta oscillates in a canyon.";
export type DirectorClient = (
  request: DirectorRoundRequest,
) => Promise<DirectorResponse>;

export type StageManagerOptions = {
  pack: LessonPack;
  catalog: BoardCatalog;
  boardStore: StoreApi<BoardStore>;
  callDirector: DirectorClient;
  now?: () => number;
  injectConclusion?: (text: string) => void;
  restored?: StageManagerSnapshot;
  mode?: "normal" | "demo" | "test";
};

type Listener = () => void;

function asJson(value: unknown): JsonValue {
  return JSON.parse(JSON.stringify(value)) as JsonValue;
}

export class StageManager {
  private readonly pack: LessonPack;
  private readonly catalog: BoardCatalog;
  private readonly boardStore: StoreApi<BoardStore>;
  private readonly callDirector: DirectorClient;
  private readonly now: () => number;
  private readonly injectConclusion: (text: string) => void;
  private readonly mode: "normal" | "demo" | "test";
  private readonly benches = new Map<string, Bench>();
  private readonly listeners = new Set<Listener>();
  private inFlight = false;
  private lastFingerprint: string | undefined;
  private responseLanguage: DirectorResponseLanguage = "en";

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

  startDemoOpening(): boolean {
    if (this.mode !== "demo" || this.state.demoOpeningStarted) return false;
    const opening = DEMO_OPENING_LINE;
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
    const timestamp = this.now();
    this.state = {
      ...this.state,
      channel: "fallback",
      conversation: [
        ...this.state.conversation,
        {
          role: "system",
          text: `Voice interrupted. Continuing in the same class by text. ${reason}`,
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
    await this.submitStudentInput(text, responseLanguage);
  }

  async submitVoiceTranscript(
    text: string,
    responseLanguage: DirectorResponseLanguage = "en",
  ): Promise<void> {
    if (this.state.channel !== "voice") return;
    await this.submitStudentInput(text, responseLanguage);
  }

  recordActorTranscript(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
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

  private async submitStudentInput(
    text: string,
    responseLanguage: DirectorResponseLanguage,
  ): Promise<void> {
    const trimmed = text.trim();
    if (!trimmed) return;
    this.responseLanguage = responseLanguage;
    this.state = {
      ...this.state,
      conversation: [
        ...this.state.conversation,
        { role: "student", text: trimmed, timestamp: this.now() },
      ],
    };
    this.changed();
    if (
      this.mode === "demo" &&
      this.state.demoShortcutActive &&
      /(?:start|begin).*(?:beginning|basics|top)|cover the basics/i.test(trimmed)
    ) {
      const timestamp = this.now();
      this.state = {
        ...this.state,
        demoShortcutActive: false,
        demoOpeningDelivered: true,
        currentBeatId: this.pack.plan[0].id,
        conversation: [
          ...this.state.conversation,
          {
            role: "actor",
            text: "Sure, let's start from the beginning.",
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
      this.changed();
      return;
    }
    await this.handleTrigger({ type: "student-input", text: trimmed });
  }

  async handleTrigger(event: TriggerEvent): Promise<boolean> {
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
    try {
      await this.runDirectorLoop();
      return true;
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      const timestamp = this.now();
      const message =
        "The Director is temporarily unavailable. Your board, bench, and class history are safe; keep experimenting or retry with your next message.";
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
      this.logError(`Director unavailable: ${detail}`);
      return false;
    } finally {
      this.inFlight = false;
      this.changed();
    }
  }

  isDirectorInFlight() {
    return this.inFlight;
  }

  private context() {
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
      responseLanguage: this.responseLanguage,
      semanticEvents: this.state.semanticEvents,
      conversation: this.state.conversation,
      predictions: this.state.predictions,
    });
  }

  private async runDirectorLoop() {
    const priorResponses: DirectorResponse[] = [];
    let toolResults: ToolResult[] = [];
    for (let round = 0; round < 5; round += 1) {
      const context = this.context();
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
      const response = await this.callDirector({
        context,
        priorResponses,
        toolResults,
      });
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
      priorResponses.push(response);
      toolResults = [];
      let allToolsApplied = true;
      for (const call of response.toolCalls) {
        const result = this.executeTool(
          call.name,
          call.arguments,
          "director",
        );
        toolResults.push({
          callId: call.callId,
          output: result.ok
            ? result.output ?? { status: "applied" }
            : { status: "rejected" },
        });
        if (!result.ok) allToolsApplied = false;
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

      const targetBeat = this.pack.plan.find(
        (beat) => beat.id === response.beatId,
      );
      const entryAction = targetBeat?.actions[0];
      if (
        response.beatId !== this.state.currentBeatId &&
        entryAction?.do === "preset"
      ) {
        const benchRef = this.pack.benches.find(
          (bench) => bench.id === entryAction.benchId,
        );
        const preset = benchRef?.presets.find(
          (item) => item.id === entryAction.presetId,
        );
        const declared = this.state.declaredBenches[
          entryAction.benchId
        ] as Record<string, unknown> | undefined;
        const patch = preset?.patch as Record<string, unknown> | undefined;
        const matchesPreset =
          Boolean(declared && patch) &&
          Object.entries(patch ?? {}).every(
            ([key, value]) =>
              JSON.stringify(declared?.[key]) === JSON.stringify(value),
          );
        if (!matchesPreset) {
          this.logError(
            `Director beat ${response.beatId} not advanced: entry preset ${entryAction.presetId} was not applied`,
          );
          return;
        }
      }

      const finalBeatId = this.pack.plan.at(-1)?.id;
      const completesLesson =
        response.beatId === finalBeatId &&
        response.conclusions.some((text) =>
          /(?:course|lesson)\s+(?:is\s+)?complete/i.test(text),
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
    this.logError("Director tool loop exceeded five stateless rounds");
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
        if (isCounterexamplePreset && this.state.predictions.length === 0) {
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
