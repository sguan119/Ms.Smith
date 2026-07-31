import { NextResponse } from "next/server";

import lessonPackJson from "@/content/lessons/ml-optimization.lesson-pack.json";
import {
  buildDirectorLanguageInstruction,
  buildDirectorPrompt,
} from "@/lib/director/prompts";
import {
  directorResponseSchema,
  directorRoundRequestSchema,
  type DirectorResponse,
} from "@/lib/director/types";
import { openAiDirectorTools } from "@/lib/director/tools";
import {
  completeDirectedCounterexample,
  enforceLessonScope,
  enforceVerbatimConfirmedPrediction,
} from "@/lib/director/response-contracts";
import { lessonPackSchema } from "@/lib/lesson/types";

export const runtime = "nodejs";

function outputText(output: unknown[]): string {
  return output
    .flatMap((item) => {
      if (
        typeof item === "object" &&
        item !== null &&
        "content" in item &&
        Array.isArray(item.content)
      ) {
        return item.content.flatMap((part) =>
          typeof part === "object" &&
          part !== null &&
          "text" in part &&
          typeof part.text === "string"
            ? [part.text]
            : [],
        );
      }
      return [];
    })
    .join("");
}

function parseArguments(value: unknown): unknown {
  if (typeof value !== "string") return value ?? {};
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return {};
  }
}

function normalizeResponse(payload: {
  output?: unknown[];
  output_text?: string;
}, fallbackBeatId: string): DirectorResponse {
  const output = payload.output ?? [];
  const calls = output.flatMap((item, index) => {
    if (
      typeof item !== "object" ||
      item === null ||
      !("type" in item) ||
      item.type !== "function_call" ||
      !("name" in item) ||
      typeof item.name !== "string"
    ) {
      return [];
    }
    const callId =
      "call_id" in item && typeof item.call_id === "string"
        ? item.call_id
        : `call-${index}`;
    return [
      {
        callId,
        name: item.name,
        arguments: parseArguments(
          "arguments" in item ? item.arguments : undefined,
        ),
      },
    ];
  });
  if (calls.length > 0) {
    return { beatId: fallbackBeatId, toolCalls: calls, conclusions: [] };
  }
  const text = payload.output_text ?? outputText(output);
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) {
    return {
      beatId: fallbackBeatId,
      toolCalls: [],
      conclusions: text.trim() ? [text.trim()] : [],
    };
  }
  return directorResponseSchema.parse(JSON.parse(match[0]) as unknown);
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "OPENAI_API_KEY is not configured" },
      { status: 503 },
    );
  }

  const parsed = directorRoundRequestSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid structured class state", detail: parsed.error.message },
      { status: 400 },
    );
  }

  const pack = lessonPackSchema.parse(lessonPackJson);
  const body = {
    model: "gpt-5.6",
    store: false,
    instructions: `${buildDirectorPrompt(pack)}

${buildDirectorLanguageInstruction(parsed.data.context.responseLanguage)}`,
    input: JSON.stringify({
      classState: parsed.data.context,
      currentTrigger: parsed.data.currentStudentInput
        ? {
            type: "student-input",
            text: parsed.data.currentStudentInput,
          }
        : { type: "semantic-event" },
      priorRoundOutputs: parsed.data.priorResponses,
      freshToolResults: parsed.data.toolResults,
    }),
    tools: openAiDirectorTools,
    tool_choice: "auto",
    max_output_tokens: 1200,
  };

  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Director network request failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 502 },
    );
  }
  const text = await response.text();
  let payload: {
    output?: unknown[];
    output_text?: string;
    error?: unknown;
  };
  try {
    payload = JSON.parse(text) as typeof payload;
  } catch {
    return NextResponse.json(
      { error: "Director returned a non-JSON response", detail: text.slice(0, 300) },
      { status: 502 },
    );
  }
  if (!response.ok) {
    return NextResponse.json(
      { error: "Director request failed", detail: payload.error },
      { status: response.status },
    );
  }
  try {
    return NextResponse.json(
      enforceLessonScope(
        enforceVerbatimConfirmedPrediction(
          completeDirectedCounterexample(
            normalizeResponse(payload, parsed.data.context.currentBeatId),
            parsed.data.context.board,
          ),
          parsed.data.context.conversationTail,
        ),
        parsed.data.currentStudentInput,
        parsed.data.context.responseLanguage,
        parsed.data.context.currentBeatId,
      ),
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: "Director returned an invalid response",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 502 },
    );
  }
}
