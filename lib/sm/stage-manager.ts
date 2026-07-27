import type { StoreApi } from "zustand/vanilla";

import type { Bench } from "@/lib/benches/contract";
import { benchRegistry } from "@/lib/benches/registry";
import { boardSnapshot, type BoardStore } from "@/lib/board/store";
import type { BoardCatalog } from "@/lib/board/types";
import {
  type ConversationEntry,
  type DirectorResponse,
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
  RecipeRecord,
  StageManagerError,
  StageManagerSnapshot,
} from "./types";

export type ToolSource = "director" | "actor";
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
  private readonly benches = new Map<string, Bench>();
  private readonly listeners = new Set<Listener>();
  private inFlight = false;
  private lastFingerprint: string | undefined;

  private state: StageManagerSnapshot;
  readonly executionTrace: string[] = [];

  constructor(options: StageManagerOptions) {
    this.pack = options.pack;
    this.catalog = options.catalog;
    this.boardStore = options.boardStore;
    this.callDirector = options.callDirector;
    this.now = options.now ?? Date.now;
    this.injectConclusion = options.injectConclusion ?? (() => undefined);
    this.state =
      options.restored ??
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
        recipeSequence: 1,
        channel: "text",
      } satisfies StageManagerSnapshot);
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

  getSnapshot(): StageManagerSnapshot {
    return structuredClone(this.state);
  }

  setChannel(channel: StageManagerSnapshot["channel"]) {
    this.state = { ...this.state, channel };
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
    return result;
  }

  async submitText(text: string): Promise<void> {
    await this.submitStudentInput(text);
  }

  async submitVoiceTranscript(text: string): Promise<void> {
    if (this.state.channel !== "voice") return;
    await this.submitStudentInput(text);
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

  private async submitStudentInput(text: string): Promise<void> {
    const trimmed = text.trim();
    if (!trimmed) return;
    this.state = {
      ...this.state,
      conversation: [
        ...this.state.conversation,
        { role: "student", text: trimmed, timestamp: this.now() },
      ],
    };
    this.changed();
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
      this.logError(
        `Director unavailable: ${error instanceof Error ? error.message : String(error)}`,
      );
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
      semanticEvents: this.state.semanticEvents,
      conversation: this.state.conversation,
      predictions: this.state.predictions,
    });
  }

  private async runDirectorLoop() {
    const priorResponses: DirectorResponse[] = [];
    let toolResults: ToolResult[] = [];
    for (let round = 0; round < 5; round += 1) {
      const response = await this.callDirector({
        context: this.context(),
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
      this.state = { ...this.state, currentBeatId: response.beatId };
      priorResponses.push(response);
      toolResults = [];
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
      }
      if (response.toolCalls.some((call) => call.name === "bench_read")) {
        continue;
      }

      if (response.confirmedPrediction) {
        this.state = {
          ...this.state,
          predictions: [
            ...this.state.predictions,
            {
              source: "assertion",
              text: response.confirmedPrediction,
              timestamp: this.now(),
              ...(response.diagnosis
                ? { misconceptionId: response.diagnosis }
                : {}),
            },
          ],
        };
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
      return { ok: false };
    }
    const parsed = parseToolArguments(name, input);
    if (!parsed.success) {
      this.logError(`illegal tool call ${name}: ${parsed.error}`);
      return { ok: false };
    }
    const args = parsed.data as Record<string, unknown>;
    const board = this.boardStore.getState();
    const trace = () => this.executionTrace.push(`tool:${name}`);

    switch (name as DirectorToolName) {
      case "board_add": {
        const elementId = args.elementId as string;
        if (!this.catalog.entries.has(elementId)) {
          this.logError(`unknown element reference: ${elementId}`);
          return { ok: false };
        }
        const before = board.appendLog.length;
        board.boardAdd(elementId);
        if (this.boardStore.getState().appendLog.length === before) return { ok: false };
        trace();
        return { ok: true };
      }
      case "board_highlight":
        if (!this.catalog.entries.has(args.elementId as string)) {
          this.logError(`unknown highlight reference: ${args.elementId}`);
          return { ok: false };
        }
        board.boardHighlight(args.elementId as string, args.part as string | undefined);
        trace();
        return { ok: true };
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
      case "expand":
        board.expand(args.elementId as string);
        trace();
        return { ok: true };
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
