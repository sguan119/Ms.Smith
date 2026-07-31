import { describe, expect, it } from "vitest";

import { REALTIME_LANGUAGES } from "@/lib/actor/session";
import {
  isDemoOpening,
  learnerCopy,
} from "@/lib/i18n/learner-copy";

describe("fixed learner-facing copy", () => {
  it("keeps the English demo opening byte-for-byte compatible", () => {
    expect(learnerCopy("en").demoOpening).toBe(
      "Hi there! Since this is a hackathon demo and time is limited, let's start straight from the bench and see how the learning rate changes the training trajectory. You can interrupt me at any time; and if you'd rather learn from the beginning, I'll start from the top of the course right away.",
    );
  });

  it("provides reviewed non-English copy for every supported language", () => {
    const english = learnerCopy("en");
    for (const { code } of REALTIME_LANGUAGES) {
      const copy = learnerCopy(code);
      for (const value of Object.values(copy)) {
        expect(value.trim().length).toBeGreaterThan(0);
      }
      if (code !== "en") {
        for (const key of Object.keys(copy) as Array<keyof typeof copy>) {
          expect(copy[key]).not.toBe(english[key]);
        }
      }
    }
  });

  it("uses deterministic Spanish copy for the full fixed voice path", () => {
    expect(learnerCopy("es")).toMatchObject({
      acknowledgement:
        "Te escucho. Déjame relacionar eso con la lección.",
      demoStartOver: "Claro, empecemos desde el principio.",
      voiceFallbackMessage:
        "La voz se interrumpió. Continuamos la misma clase por texto.",
      directorFallbackTitle: "Conexión con el Director no disponible",
      offTopicRedirect:
        "No puedo crear contenido no relacionado durante esta lección. Volvamos al experimento activo sobre la tasa de aprendizaje.",
    });
    expect(learnerCopy("es").demoOpening).toMatch(/^¡Hola!/);
    expect(learnerCopy("es").demoOpening).toContain(
      "tasa de aprendizaje",
    );
    expect(isDemoOpening(learnerCopy("es").demoOpening)).toBe(true);
    expect(isDemoOpening("model-authored opening")).toBe(false);
  });
});
