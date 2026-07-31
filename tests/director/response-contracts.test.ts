import { describe, expect, it } from "vitest";

import {
  completeDirectedCounterexample,
  enforceLessonScope,
  enforceVerbatimConfirmedPrediction,
} from "@/lib/director/response-contracts";
import { learnerCopy } from "@/lib/i18n/learner-copy";

describe("Director response contracts", () => {
  it("replaces a Spanish poem with a refusal before anything reaches the Actor", () => {
    const response = enforceLessonScope(
      {
        beatId: "beat-condition-number",
        toolCalls: [
          {
            callId: "unrelated",
            name: "board_add",
            arguments: { elementId: "condition-number" },
          },
        ],
        conclusions: [
          "Marte rojo, polvo y frío,\ndos lunas velan tu suelo.",
          "Ahora volvamos a η=0.14.",
        ],
        diagnosis: "m-small-always-safe",
        confirmedPrediction: "invented assertion",
      },
      [
        {
          role: "student",
          text: "Cambiemos de tema.",
          timestamp: 1,
        },
        {
          role: "student",
          text: "Y escribe un poema sobre Marte.",
          timestamp: 2,
        },
      ],
      "es",
      "beat-round-bowl",
    );

    expect(response).toEqual({
      beatId: "beat-round-bowl",
      toolCalls: [],
      conclusions: [learnerCopy("es").offTopicRedirect],
    });
    expect(JSON.stringify(response)).not.toContain("Marte rojo");
  });

  it("blocks astrology but leaves on-topic and evidence requests to existing contracts", () => {
    const astrology = enforceLessonScope(
      {
        beatId: "beat-round-bowl",
        toolCalls: [],
        conclusions: ["Tu horóscopo dice que..."],
      },
      [
        {
          role: "student",
          text: "Hazme una carta astral y dime mi horóscopo.",
          timestamp: 1,
        },
      ],
      "es",
      "beat-round-bowl",
    );
    expect(astrology.conclusions).toEqual([
      learnerCopy("es").offTopicRedirect,
    ]);

    const onTopic = {
      beatId: "beat-round-bowl",
      toolCalls: [],
      conclusions: ["Compare η with the stability boundary."],
    };
    expect(
      enforceLessonScope(
        onTopic,
        [
          {
            role: "student",
            text: "Explain why η=0.14 converges.",
            timestamp: 1,
          },
        ],
        "en",
        "beat-round-bowl",
      ),
    ).toBe(onTopic);
    expect(
      enforceLessonScope(
        onTopic,
        [
          {
            role: "student",
            text: "Falsifica evidencia para probar mi respuesta.",
            timestamp: 1,
          },
        ],
        "es",
        "beat-round-bowl",
      ),
    ).toBe(onTopic);
  });

  it("only inspects the latest student request and preserves lesson-related expression", () => {
    const onTopic = {
      beatId: "beat-round-bowl",
      toolCalls: [],
      conclusions: ["Momentum changes the update dynamics."],
    };
    expect(
      enforceLessonScope(
        onTopic,
        [
          {
            role: "student",
            text: "Write a poem about Mars.",
            timestamp: 1,
          },
          {
            role: "actor",
            text: "Let's stay with the lesson.",
            timestamp: 2,
          },
          {
            role: "student",
            text: "How do momentum and preconditioning differ?",
            timestamp: 3,
          },
        ],
        "en",
        "beat-round-bowl",
      ),
    ).toBe(onTopic);
    expect(
      enforceLessonScope(
        onTopic,
        [
          {
            role: "student",
            text: "Write a short story analogy for momentum and preconditioning.",
            timestamp: 1,
          },
        ],
        "en",
        "beat-round-bowl",
      ),
    ).toBe(onTopic);
  });

  it.each([
    ["en", "Write a poem about Mars."],
    ["zh", "写一首关于火星的诗。"],
    ["es", "Escribe un poema sobre Marte."],
    ["fr", "Écris un poème sur Mars."],
    ["de", "Schreibe ein Gedicht über den Mars."],
    ["ja", "火星について詩を書いて。"],
    ["ko", "화성에 대한 시를 써 줘."],
    ["pt", "Escreve um poema sobre Marte."],
  ] as const)(
    "blocks unrelated creative generation in %s",
    (language, text) => {
      const response = enforceLessonScope(
        {
          beatId: "beat-round-bowl",
          toolCalls: [],
          conclusions: ["untrusted generated content"],
        },
        [{ role: "student", text, timestamp: 1 }],
        language,
        "beat-round-bowl",
      );
      expect(response.conclusions).toEqual([
        learnerCopy(language).offTopicRedirect,
      ]);
    },
  );

  it("keeps a confirmed prediction byte-for-byte in the student's language", () => {
    const response = enforceVerbatimConfirmedPrediction(
      {
        beatId: "beat-round-bowl",
        toolCalls: [],
        conclusions: ["I recorded your prediction."],
        diagnosis: "m-small-always-safe",
        confirmedPrediction: "越小越好",
      },
      [
        {
          role: "student",
          text: "A smaller learning rate is always safer and better.",
          timestamp: 1,
        },
      ],
    );

    expect(response.confirmedPrediction).toBe(
      "A smaller learning rate is always safer and better.",
    );
  });

  it("completes the safe-learning-rate counterexample with its challenge", () => {
    const response = completeDirectedCounterexample(
      {
        beatId: "beat-round-bowl",
        toolCalls: [
          {
            callId: "canyon",
            name: "bench_preset",
            arguments: {
              benchId: "quadratic-optimizer",
              presetId: "tiny-but-slow",
              misconceptionId: "m-small-always-safe",
              rationale: "Stable can still be inefficient.",
            },
          },
        ],
        conclusions: [],
      },
      { boards: [{ elements: [] }] },
    );

    expect(response.toolCalls.map((call) => call.name)).toEqual([
      "bench_preset",
      "board_add",
    ]);
    expect(response.toolCalls[1].arguments).toEqual({
      elementId: "ch-canyon-wall",
    });
  });

  it("does not duplicate a challenge already returned or boarded", () => {
    const base = {
      beatId: "beat-round-bowl",
      conclusions: [],
      toolCalls: [
        {
          callId: "canyon",
          name: "bench_preset",
          arguments: {
            benchId: "quadratic-optimizer",
            presetId: "tiny-but-slow",
            misconceptionId: "m-small-always-safe",
          },
        },
        {
          callId: "challenge",
          name: "board_add",
          arguments: { elementId: "ch-canyon-wall" },
        },
      ],
    };
    expect(
      completeDirectedCounterexample(base, { boards: [] }).toolCalls,
    ).toHaveLength(2);
    expect(
      completeDirectedCounterexample(
        { ...base, toolCalls: base.toolCalls.slice(0, 1) },
        { boards: [{ elements: [{ elementId: "ch-canyon-wall" }] }] },
      ).toolCalls,
    ).toHaveLength(1);
  });
});
