import type {
  ConversationEntry,
  DirectorResponse,
  DirectorToolCall,
} from "./types";

function argumentsRecord(call: DirectorToolCall) {
  return typeof call.arguments === "object" && call.arguments !== null
    ? (call.arguments as Record<string, unknown>)
    : {};
}

export function enforceVerbatimConfirmedPrediction(
  response: DirectorResponse,
  conversationTail: ConversationEntry[],
): DirectorResponse {
  if (!response.confirmedPrediction) return response;
  const latestStudent = [...conversationTail]
    .reverse()
    .find((entry) => entry.role === "student");
  if (!latestStudent) return response;
  return {
    ...response,
    confirmedPrediction: latestStudent.text,
  };
}

export function completeDirectedCounterexample(
  response: DirectorResponse,
  board: unknown,
): DirectorResponse {
  const canyonPreset = response.toolCalls.find((call) => {
    const arguments_ = argumentsRecord(call);
    return (
      call.name === "bench_preset" &&
      arguments_.benchId === "quadratic-optimizer" &&
      arguments_.presetId === "tiny-but-slow" &&
      arguments_.misconceptionId === "m-small-always-safe"
    );
  });
  if (!canyonPreset) return response;

  const challengeId = "ch-canyon-wall";
  const challengeAlreadyCalled = response.toolCalls.some(
    (call) =>
      call.name === "board_add" &&
      argumentsRecord(call).elementId === challengeId,
  );
  const challengeAlreadyBoarded = JSON.stringify(board).includes(
    `"elementId":"${challengeId}"`,
  );
  if (challengeAlreadyCalled || challengeAlreadyBoarded) return response;

  return {
    ...response,
    toolCalls: [
      ...response.toolCalls,
      {
        callId: `${canyonPreset.callId}-challenge`,
        name: "board_add",
        arguments: { elementId: challengeId },
      },
    ],
  };
}
