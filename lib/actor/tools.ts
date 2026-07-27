import { ACTOR_TOOL_NAMES, directorToolSchemas } from "@/lib/director/tools";

export type ActorToolName = (typeof ACTOR_TOOL_NAMES)[number];

const descriptions: Record<ActorToolName, string> = {
  board_highlight:
    "Point at an already-visible lesson-pack element or one of its stable parts.",
  board_clear_highlight: "Clear the current teaching highlight.",
  bench_read:
    "Read the current declared and transient state of a lesson-pack bench.",
  expand: "Expand an already-visible eligible element without changing its state.",
  collapse: "Collapse the currently expanded element.",
};

function parameters(name: ActorToolName): Record<string, unknown> {
  switch (name) {
    case "board_highlight":
      return {
        type: "object",
        properties: {
          elementId: { type: "string" },
          part: { type: "string" },
        },
        required: ["elementId"],
        additionalProperties: false,
      };
    case "bench_read":
      return {
        type: "object",
        properties: { benchId: { type: "string" } },
        required: ["benchId"],
        additionalProperties: false,
      };
    case "expand":
      return {
        type: "object",
        properties: { elementId: { type: "string" } },
        required: ["elementId"],
        additionalProperties: false,
      };
    case "collapse":
      return {
        type: "object",
        properties: { elementId: { type: "string" } },
        additionalProperties: false,
      };
    case "board_clear_highlight":
      return { type: "object", properties: {}, additionalProperties: false };
  }
}

export const openAiActorTools = ACTOR_TOOL_NAMES.map((name) => ({
  type: "function" as const,
  name,
  description: descriptions[name],
  parameters: parameters(name),
}));

export function parseActorToolArguments(name: string, input: unknown) {
  if (!ACTOR_TOOL_NAMES.includes(name as ActorToolName)) {
    return { success: false as const, error: `unauthorized Actor tool: ${name}` };
  }
  const parsed = directorToolSchemas[name as ActorToolName].safeParse(input);
  return parsed.success
    ? { success: true as const, data: parsed.data }
    : { success: false as const, error: parsed.error.message };
}
