import { readFile } from "node:fs/promises";
import path from "node:path";

import { lessonPackSchema, type LessonPack } from "./types";

export const defaultLessonPackPath = path.join(
  process.cwd(),
  "content",
  "lessons",
  "ml-optimization.lesson-pack.json",
);

export function parseLessonPack(input: unknown): LessonPack {
  return lessonPackSchema.parse(input);
}

export async function loadLessonPack(
  filePath: string = defaultLessonPackPath,
): Promise<LessonPack> {
  const source = await readFile(filePath, "utf8");
  return parseLessonPack(JSON.parse(source) as unknown);
}
