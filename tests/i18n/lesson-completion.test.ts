import { describe, expect, it } from "vitest";

import { REALTIME_LANGUAGES } from "@/lib/actor/session";
import {
  declaresLessonCompletion,
  lessonCompletionDeclaration,
} from "@/lib/i18n/lesson-completion";

describe("lesson completion declarations", () => {
  it.each([
    ["en", "Lesson complete."],
    ["zh", "课程已完成。"],
    ["es", "Lección completada."],
    ["fr", "Leçon terminée."],
    ["de", "Lektion abgeschlossen."],
    ["ja", "レッスン完了。"],
    ["ko", "수업이 완료되었습니다."],
    ["pt", "Aula concluída."],
  ] as const)("recognizes the reviewed %s declaration", (language, text) => {
    expect(lessonCompletionDeclaration(language)).toBe(text);
    expect(
      declaresLessonCompletion(
        `Evidence summary first. ${text}`,
        language,
      ),
    ).toBe(true);
  });

  it("keeps every supported language mapped", () => {
    for (const { code } of REALTIME_LANGUAGES) {
      expect(lessonCompletionDeclaration(code).trim()).not.toBe("");
    }
  });

  it("rejects negated and merely prospective completion wording", () => {
    expect(
      declaresLessonCompletion(
        "La lección no está completada.",
        "es",
      ),
    ).toBe(false);
    expect(
      declaresLessonCompletion(
        "Terminaremos la lección después del próximo experimento.",
        "es",
      ),
    ).toBe(false);
    expect(
      declaresLessonCompletion(
        "The lesson is not complete.",
        "en",
      ),
    ).toBe(false);
  });
});
