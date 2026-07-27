import type { LessonPack } from "@/lib/lesson/types";

import { COLUMN_WIDTH } from "./layout";
import type { BoardCatalog, BoardCatalogEntry } from "./types";

const DEFAULT_COMPONENT_ASPECTS: Record<string, number> = {
  "eigen-direction": 1.6,
  "multiplier-regime": 1.6,
  "condition-number-compare": 1.6,
  "preconditioning-geometry": 1.6,
  "loss-surface": 1.45,
};

export function buildBoardCatalog(
  lessonPack: LessonPack,
  componentAspects: Record<string, number> = DEFAULT_COMPONENT_ASPECTS,
): BoardCatalog {
  const entries = new Map<string, BoardCatalogEntry>();

  for (const note of lessonPack.assets.notes) {
    entries.set(note.id, {
      type: note.role === "takeaway" ? "takeaway" : "note",
      elementId: note.id,
      text: note.text,
    });
  }
  for (const formula of lessonPack.assets.formulas) {
    entries.set(formula.id, {
      type: "formula",
      elementId: formula.id,
      latex: formula.latex,
      label: formula.label,
      ...(formula.note ? { note: formula.note } : {}),
    });
  }
  for (const challenge of lessonPack.assets.challenges) {
    entries.set(challenge.id, {
      type: "challenge",
      elementId: challenge.id,
      benchId: challenge.benchId,
      task: challenge.task,
      prediction: challenge.prediction,
      verdict: challenge.verdict,
    });
  }
  for (const figure of lessonPack.figures) {
    entries.set(figure.id, {
      type: "figure",
      elementId: figure.id,
      component: figure.component,
      ...(figure.props === undefined ? {} : { props: figure.props }),
      ...(figure.caption ? { caption: figure.caption } : {}),
      expandable: true,
    });
  }
  for (const bench of lessonPack.benches) {
    entries.set(bench.id, {
      type: "bench",
      elementId: bench.id,
      component: bench.component,
      declaredState: bench.initialState,
      expandable: true,
    });
  }

  return {
    lessonId: lessonPack.id,
    entries,
    componentAspects,
  };
}

export function fixedComponentHeight(
  entry: BoardCatalogEntry,
  catalog: BoardCatalog,
): number | undefined {
  if (entry.type !== "figure" && entry.type !== "bench") return undefined;
  const aspect = catalog.componentAspects[entry.component];
  if (!aspect || !Number.isFinite(aspect) || aspect <= 0) return undefined;
  return COLUMN_WIDTH / aspect;
}
