import type {
  ConversationEntry,
  DirectorContext,
  PredictionRecord,
  SemanticEvent,
} from "./types";

export type TriggerEvent =
  | { type: "student-input"; text: string }
  | { type: "challenge-prediction"; challengeId: string; optionIndex: number }
  | { type: "challenge-verdict"; challengeId: string; verdict: "pass" | "fail" }
  | { type: "semantic-event"; event: SemanticEvent }
  | { type: "bench-outcome"; benchId: string; outcome: string }
  | { type: "beat-ready"; beatId: string }
  | { type: "tool-continuation"; callIds: string[] }
  | { type: "raw-pointer"; x: number; y: number };

export type TriggerMemory = {
  inFlight: boolean;
  lastFingerprint?: string;
};

export const TRIGGER_RULES = Object.freeze({
  T1: "student-input",
  T2: "challenge-verdict",
  T3: "semantic-event",
  T4: "bench-outcome",
  T5: "beat-ready",
  T6: "tool-continuation",
} as const);

/**
 * Appendix A.5 is cited by the execution plan but absent from the frozen repo.
 * This is the smallest policy derivable from roles.md: T1–T6 are the six
 * semantic event families below. Raw high-frequency input, repeated machine
 * events, and new work during an in-flight round are suppressed; a tool
 * continuation is never suppressed. Student utterance de-duplication belongs
 * to the Realtime item boundary, not this cross-turn semantic trigger memory.
 * Tests in roles-invariants.test.ts lock this interpretation.
 */
export function triggerFingerprint(event: TriggerEvent): string {
  return JSON.stringify(event);
}

export function shouldTriggerDirector(
  event: TriggerEvent,
  memory: TriggerMemory,
): boolean {
  // Prediction clicks are recorded deterministically and intentionally wait
  // for the next semantic trigger (e2e C2: zero Director call on click).
  if (event.type === "raw-pointer" || event.type === "challenge-prediction") {
    return false;
  }
  if (event.type === "tool-continuation") return true;
  if (memory.inFlight) return false;
  if (event.type === "student-input") return true;
  return triggerFingerprint(event) !== memory.lastFingerprint;
}

export const CONTEXT_LIMITS = Object.freeze({
  conversationTail: 10,
  semanticEvents: 12,
  predictions: 12,
});

export function trimDirectorContext(input: {
  lessonId: string;
  currentBeatId: string;
  board: DirectorContext["board"];
  benches: DirectorContext["benches"];
  responseLanguage: DirectorContext["responseLanguage"];
  semanticEvents: SemanticEvent[];
  conversation: ConversationEntry[];
  predictions: PredictionRecord[];
}): DirectorContext {
  return {
    lessonId: input.lessonId,
    currentBeatId: input.currentBeatId,
    board: input.board,
    benches: input.benches,
    responseLanguage: input.responseLanguage,
    semanticEvents: input.semanticEvents.slice(-CONTEXT_LIMITS.semanticEvents),
    conversationTail: input.conversation.slice(
      -CONTEXT_LIMITS.conversationTail,
    ),
    predictions: input.predictions.slice(-CONTEXT_LIMITS.predictions),
  };
}
