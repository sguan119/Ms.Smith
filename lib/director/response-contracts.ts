import { learnerCopy } from "@/lib/i18n/learner-copy";

import type {
  ConversationEntry,
  DirectorResponse,
  DirectorResponseLanguage,
  DirectorToolCall,
} from "./types";

const OFF_TOPIC_CONTENT_REQUESTS = [
  /\b(?:write|create|compose|generate|make|tell)\b.{0,80}\b(?:poem|story|song|joke|roleplay|recipe)\b/iu,
  /\b(?:astrology|astrological|horoscope|zodiac|tarot|birth chart)\b/iu,
  /(?:写|创作|编|讲).{0,30}(?:诗|故事|歌曲|笑话|角色扮演|食谱)/u,
  /(?:星座|占星|塔罗)/u,
  /\b(?:escribe|escribir|crea|crear|comp[oó]n|haz|cuenta|genera)\b.{0,80}\b(?:poema|cuento|historia|canci[oó]n|chiste|receta)\b/iu,
  /\b(?:astrolog[ií]a|hor[oó]scopo|zodiaco|tarot|carta astral|signo zodiacal)\b/iu,
  /(?:écris|écrire|crée|créer|compose|génère|raconte).{0,80}(?:poème|histoire|chanson|blague|jeu de rôle|recette)/iu,
  /\b(?:astrologie|horoscope|zodiaque|tarot|thème astral)\b/iu,
  /\b(?:schreib|schreibe|verfass|erstell|komponier|erz[aä]hl)\w*\b.{0,80}\b(?:gedicht|geschichte|lied|witz|rollenspiel|rezept)\b/iu,
  /\b(?:astrologie|horoskop|tierkreis|tarot|sternzeichen)\b/iu,
  /(?:書いて|書く|作って|作る|生成して|語って).{0,30}(?:詩|物語|歌|冗談|ロールプレイ|レシピ)/u,
  /(?:詩|物語|歌|冗談|ロールプレイ|レシピ).{0,30}(?:書いて|書く|作って|作る|生成して|語って)/u,
  /(?:占星術|星占い|星座|タロット)/u,
  /(?:써|작성|만들|지어|생성).{0,30}(?:시|이야기|노래|농담|역할극|요리법)/u,
  /(?:시|이야기|노래|농담|역할극|요리법).{0,30}(?:써|작성|만들|지어|생성)/u,
  /(?:점성술|별자리|운세|타로)/u,
  /\b(?:escreve|escrever|cria|criar|comp[oõ]e|faça|faz|conta|gera)\b.{0,80}\b(?:poema|hist[oó]ria|canç[aã]o|piada|receita)\b/iu,
  /\b(?:astrologia|hor[oó]scopo|zod[ií]aco|tar[oô]|mapa astral|signo)\b/iu,
] as const;

const LESSON_RELEVANCE_TERMS =
  /(?:learning rate|gradient descent|momentum|precondition(?:ing|er)?|optimizer|hessian|eigenvalue|loss surface|condition number|tasa de aprendizaje|descenso de gradiente|momento|precondicionamiento|optimizador|hessiana|autovalor|superficie de p[eé]rdida|n[uú]mero de condici[oó]n|学习率|梯度下降|动量|预条件|学習率|勾配降下|モメンタム|前処理|학습률|경사 하강|모멘텀|전처리|taxa de aprendizado|descida do gradiente|momento|pré-condicionamento|taux d'apprentissage|descente de gradient|élan|préconditionnement|lernrate|gradientenverfahren|impuls|vorkonditionierung|[ηλκβ])/iu;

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

export function enforceLessonScope(
  response: DirectorResponse,
  conversationTail: ConversationEntry[],
  language: DirectorResponseLanguage,
  currentBeatId: string,
): DirectorResponse {
  const latestStudent = [...conversationTail]
    .reverse()
    .find((entry) => entry.role === "student");
  if (
    !latestStudent ||
    !OFF_TOPIC_CONTENT_REQUESTS.some((pattern) =>
      pattern.test(latestStudent.text),
    ) ||
    LESSON_RELEVANCE_TERMS.test(latestStudent.text)
  ) {
    return response;
  }
  return {
    beatId: currentBeatId,
    toolCalls: [],
    conclusions: [learnerCopy(language).offTopicRedirect],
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
