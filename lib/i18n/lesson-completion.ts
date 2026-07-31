import type { DirectorResponseLanguage } from "@/lib/director/types";

const COMPLETION_DECLARATIONS = {
  en: "Lesson complete.",
  zh: "课程已完成。",
  es: "Lección completada.",
  fr: "Leçon terminée.",
  de: "Lektion abgeschlossen.",
  ja: "レッスン完了。",
  ko: "수업이 완료되었습니다.",
  pt: "Aula concluída.",
} as const satisfies Record<DirectorResponseLanguage, string>;

const COMPLETION_PATTERNS: Record<
  DirectorResponseLanguage,
  readonly RegExp[]
> = {
  en: [
    /\b(?:course|lesson)\s+(?:(?:is|is now|has been|was)\s+)?complete\b/iu,
    /\b(?:you|we|the student|the learner)\s+(?:(?:have|has|had)\s+)?(?:successfully\s+)?completed\s+(?:the\s+)?(?:course|lesson)\b/iu,
    /^\s*(?:successfully\s+)?completed\s+(?:the\s+)?(?:course|lesson)\b/iu,
    /\b(?:(?:course|lesson)\s+completion|completion of (?:the\s+)?(?:course|lesson))\s+(?:(?:is|has been)\s+)?(?:confirmed|recorded)\b/iu,
  ],
  zh: [
    /(?:课程|本课|这节课)(?:已|已经)?(?:完成|结束)/u,
    /(?:你|您)(?:已|已经)?完成(?:了)?(?:课程|本课|这节课)/u,
  ],
  es: [
    /\b(?:la\s+)?lecci[oó]n\s+(?:(?:est[aá]|ha sido)\s+)?(?:completada|terminada|finalizada)\b/iu,
    /\b(?:el\s+)?curso\s+(?:(?:est[aá]|ha sido)\s+)?(?:completado|terminado|finalizado)\b/iu,
    /\b(?:has|hemos|han)\s+(?:completado|terminado|finalizado)\s+(?:la\s+lecci[oó]n|el\s+curso)\b/iu,
  ],
  fr: [
    /\b(?:la\s+)?leçon\s+(?:(?:est|a été)\s+)?(?:terminée|achevée|complétée)\b/iu,
    /\b(?:le\s+)?cours\s+(?:(?:est|a été)\s+)?(?:terminé|achevé|complété)\b/iu,
    /\b(?:vous avez|nous avons)\s+(?:terminé|achevé|complété)\s+(?:la\s+leçon|le\s+cours)\b/iu,
  ],
  de: [
    /\b(?:die\s+)?lektion\s+(?:ist\s+)?(?:abgeschlossen|beendet)\b/iu,
    /\b(?:der\s+)?kurs\s+(?:ist\s+)?(?:abgeschlossen|beendet)\b/iu,
    /\b(?:du hast|wir haben|sie haben)\s+(?:die\s+lektion|den\s+kurs)\s+(?:abgeschlossen|beendet)\b/iu,
  ],
  ja: [
    /(?:レッスン|授業|コース)(?:は|が)?(?:完了|終了)(?:しました|です)?/u,
  ],
  ko: [
    /(?:수업|강의|과정)(?:이|가|은|는)?\s*(?:완료|종료)(?:되었|됐|되었습니다|됐습니다|입니다)?/u,
  ],
  pt: [
    /\b(?:a\s+)?(?:aula|lição)\s+(?:(?:está|foi)\s+)?(?:concluída|completa|finalizada)\b/iu,
    /\b(?:o\s+)?curso\s+(?:(?:está|foi)\s+)?(?:concluído|completo|finalizado)\b/iu,
    /\b(?:você concluiu|concluímos)\s+(?:a\s+aula|a\s+lição|o\s+curso)\b/iu,
  ],
};

const NEGATED_COMPLETION_PATTERNS: Record<
  DirectorResponseLanguage,
  readonly RegExp[]
> = {
  en: [/\b(?:not|hasn't|haven't|incomplete)\b.{0,40}\b(?:complete|completed|completion)\b/iu],
  zh: [/(?:尚未|还没|還沒|未|没有|沒有).{0,12}(?:完成|结束)/u],
  es: [
    /(?:\bno\b|\ba[uú]n no\b|\btodav[ií]a no\b).{0,40}(?:completad|terminad|finalizad)/iu,
    /\bincomplet/iu,
  ],
  fr: [
    /(?:\bpas\b|\bnon\b).{0,40}(?:termin|achev|compl)/iu,
    /\bincompl/iu,
  ],
  de: [
    /(?:\bnicht\b|\bnoch nicht\b).{0,40}(?:abgeschlossen|beendet|fertig)/iu,
    /\bunvollst/iu,
  ],
  ja: [/(?:未完了|未終了|完了していない|終了していない)/u],
  ko: [/(?:미완료|완료되지 않|끝나지 않|종료되지 않)/u],
  pt: [
    /(?:\bn[aã]o\b|\bainda n[aã]o\b).{0,40}(?:conclu|complet|finaliz)/iu,
    /\bincomplet/iu,
  ],
};

export function lessonCompletionDeclaration(
  language: DirectorResponseLanguage,
): string {
  return COMPLETION_DECLARATIONS[language];
}

export function declaresLessonCompletion(
  text: string,
  language: DirectorResponseLanguage,
): boolean {
  const normalized = text.normalize("NFKC");
  if (
    NEGATED_COMPLETION_PATTERNS[language].some((pattern) =>
      pattern.test(normalized),
    )
  ) {
    return false;
  }
  return COMPLETION_PATTERNS[language].some((pattern) =>
    pattern.test(normalized),
  );
}
