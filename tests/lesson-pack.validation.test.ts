import path from "node:path";

import katex from "katex";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { loadLessonPack } from "../lib/lesson/load";
import type { LessonPack, PlannedAction } from "../lib/lesson/types";

const pairSchema = z.tuple([z.number(), z.number()]);
const optimizerStateSchema = z
  .object({
    optimizer: z.enum(["gd", "momentum", "precond"]),
    eta: z.number().min(0.001).max(1.2),
    beta: z.number().min(0).max(0.99),
    lambda: pairSchema,
    rotation: z.number().min(0).max(90),
    start: pairSchema,
    showEigenbasis: z.boolean(),
    running: z.boolean(),
    precondBasis: z.enum(["eigen", "screen"]).optional(),
    precondDiag: pairSchema.optional(),
  })
  .strict();
const optimizerPatchSchema = optimizerStateSchema.partial();

type FigureStub = {
  propsSchema: z.ZodType;
  source: string;
};

type BenchStub = {
  stateSchema: z.ZodType;
  patchSchema: z.ZodType;
  predicates: Record<string, (state: unknown) => boolean>;
  source: string;
};

// Temporary Step 1 registries. Step 3 replaces these with the real component
// registries and reruns this same acceptance suite.
const figureRegistry: Record<string, FigureStub> = {
  "eigen-direction": {
    propsSchema: z.undefined(),
    source: "export function EigenDirectionFigure() { return null; }",
  },
  "multiplier-regime": {
    propsSchema: z.undefined(),
    source: "export function MultiplierRegimeFigure() { return null; }",
  },
  "condition-number-compare": {
    propsSchema: z
      .object({
        kappas: z.array(z.number().positive()).min(1),
        stepBudget: z.number().int().positive(),
      })
      .strict(),
    source: "export function ConditionNumberFigure() { return null; }",
  },
  "preconditioning-geometry": {
    propsSchema: z.undefined(),
    source: "export function PreconditioningGeometryFigure() { return null; }",
  },
};

const benchRegistry: Record<string, BenchStub> = {
  "loss-surface": {
    stateSchema: optimizerStateSchema,
    patchSchema: optimizerPatchSchema,
    predicates: {
      "converged-within": () => false,
      "converged-near-critical": () => false,
      diverged: () => false,
      oscillating: () => false,
      zigzag: () => false,
    },
    source: "export function LossSurfaceBench() { return null; }",
  },
};

const packPath = path.join(
  process.cwd(),
  "content",
  "lessons",
  "ml-optimization.lesson-pack.json",
);
const pack: LessonPack = await loadLessonPack(packPath);

function expectUnique(ids: string[], label: string) {
  expect(new Set(ids).size, `duplicate ids in ${label}`).toBe(ids.length);
}

function boardAddressableIds(lessonPack: LessonPack) {
  return [
    ...lessonPack.assets.formulas.map(({ id }) => id),
    ...lessonPack.assets.notes.map(({ id }) => id),
    ...lessonPack.assets.challenges.map(({ id }) => id),
    ...lessonPack.figures.map(({ id }) => id),
    ...lessonPack.benches.map(({ id }) => id),
  ];
}

function presetMap(lessonPack: LessonPack) {
  return new Map(
    lessonPack.benches.map((bench) => [
      bench.id,
      new Set(bench.presets.map(({ id }) => id)),
    ]),
  );
}

function expectPreset(
  presets: Map<string, Set<string>>,
  benchId: string,
  presetId: string,
  context: string,
) {
  expect(presets.has(benchId), `${context}: unknown bench ${benchId}`).toBe(true);
  expect(
    presets.get(benchId)?.has(presetId),
    `${context}: unknown preset ${benchId}/${presetId}`,
  ).toBe(true);
}

function expectActionsClosed(
  actions: PlannedAction[],
  boardIds: Set<string>,
  presets: Map<string, Set<string>>,
  context: string,
) {
  for (const action of actions) {
    if (action.do === "add") {
      expect(boardIds.has(action.id), `${context}: unknown asset ${action.id}`).toBe(true);
    } else {
      expectPreset(presets, action.benchId, action.presetId, context);
    }
  }
}

describe("lesson-pack acceptance", () => {
  it("1. has complete fields, a non-empty plan, and unique ids", () => {
    expect(pack.id).toBeTruthy();
    expect(pack.meta).toBeDefined();
    expect(pack.brief).toBeDefined();
    expect(pack.plan.length).toBeGreaterThan(0);
    expect(pack.assets).toBeDefined();
    expect(pack.figures).toBeDefined();
    expect(pack.benches).toBeDefined();
    expect(pack.misconceptions).toBeDefined();

    expectUnique(pack.plan.map(({ id }) => id), "lesson beats");
    expectUnique(boardAddressableIds(pack), "board-addressable assets");
    expectUnique(pack.benches.map(({ id }) => id), "benches");
    expectUnique(pack.misconceptions.map(({ id }) => id), "misconceptions");
    for (const bench of pack.benches) {
      expectUnique(
        bench.presets.map(({ id }) => id),
        `presets for ${bench.id}`,
      );
    }
  });

  it("2. resolves every Figure and Bench component from its registry", () => {
    for (const figure of pack.figures) {
      expect(figureRegistry[figure.component], figure.component).toBeDefined();
    }
    for (const bench of pack.benches) {
      expect(benchRegistry[bench.component], bench.component).toBeDefined();
    }
  });

  it("3. validates Figure props, Bench initial state, and preset patches", () => {
    for (const figure of pack.figures) {
      expect(() => figureRegistry[figure.component].propsSchema.parse(figure.props)).not.toThrow();
    }
    for (const bench of pack.benches) {
      const registration = benchRegistry[bench.component];
      expect(() => registration.stateSchema.parse(bench.initialState)).not.toThrow();
      for (const preset of bench.presets) {
        expect(() => registration.patchSchema.parse(preset.patch)).not.toThrow();
      }
    }

    const presets = new Map(
      pack.benches[0].presets.map(({ id, patch }) => [
        id,
        optimizerPatchSchema.parse(patch),
      ]),
    );
    const multiplier = (presetId: string, direction: 0 | 1) => {
      const preset = presets.get(presetId);
      if (!preset?.eta || !preset.lambda) {
        throw new Error(`${presetId} lacks eta or lambda`);
      }
      return 1 - preset.eta * preset.lambda[direction];
    };

    expect(Math.abs(multiplier("same-eta-canyon", 0))).toBeLessThan(1);
    expect(multiplier("same-eta-canyon", 0)).toBeLessThan(0);
    expect(multiplier("knife-edge", 0)).toBe(-1);
    expect(Math.abs(multiplier("barely-unstable", 0))).toBeGreaterThan(1);
    expect(multiplier("tiny-but-slow", 1)).toBeGreaterThan(0.98);
  });

  it("4. validates challenge options, misconception links, benches, and predicates", () => {
    const misconceptionIds = new Set(pack.misconceptions.map(({ id }) => id));
    const benchesById = new Map(pack.benches.map((bench) => [bench.id, bench]));

    for (const challenge of pack.assets.challenges) {
      const correct = challenge.prediction.options.filter(
        ({ misconceptionId }) => misconceptionId === null,
      );
      expect(correct, `${challenge.id}: correct options`).toHaveLength(1);

      for (const option of challenge.prediction.options) {
        if (option.misconceptionId !== null) {
          expect(
            misconceptionIds.has(option.misconceptionId),
            `${challenge.id}: ${option.misconceptionId}`,
          ).toBe(true);
        }
      }

      const bench = benchesById.get(challenge.benchId);
      expect(bench, `${challenge.id}: ${challenge.benchId}`).toBeDefined();
      expect(
        bench && benchRegistry[bench.component].predicates[challenge.verdict.predicateId],
        `${challenge.id}: ${challenge.verdict.predicateId}`,
      ).toBeTypeOf("function");
    }
  });

  it("5. resolves every branch misconception", () => {
    const misconceptionIds = new Set(pack.misconceptions.map(({ id }) => id));

    for (const beat of pack.plan) {
      for (const branch of beat.branches ?? []) {
        expect(
          Boolean(branch.misconceptionId || branch.then?.length),
          `${beat.id}: branch "${branch.on}" must diagnose or act`,
        ).toBe(true);
        if (branch.misconceptionId) {
          expect(
            misconceptionIds.has(branch.misconceptionId),
            `${beat.id}: ${branch.misconceptionId}`,
          ).toBe(true);
        }
      }
    }
  });

  it("6. resolves every misconception counter to a Bench preset", () => {
    const presets = presetMap(pack);

    for (const misconception of pack.misconceptions) {
      expectPreset(
        presets,
        misconception.counter.benchId,
        misconception.counter.presetId,
        misconception.id,
      );
    }
  });

  it("7. resolves every planned action and notation source", () => {
    const boardIds = new Set(boardAddressableIds(pack));
    const presets = presetMap(pack);
    const formulaIds = new Set(pack.assets.formulas.map(({ id }) => id));

    for (const beat of pack.plan) {
      expectActionsClosed(beat.actions, boardIds, presets, beat.id);
      for (const branch of beat.branches ?? []) {
        if (branch.then) {
          expectActionsClosed(branch.then, boardIds, presets, `${beat.id} branch`);
        }
      }
    }

    for (const notation of pack.brief.notation) {
      expect(
        formulaIds.has(notation.from),
        `notation ${notation.symbol}: ${notation.from}`,
      ).toBe(true);
    }
  });

  it("8. renders every formula through KaTeX", () => {
    for (const formula of pack.assets.formulas) {
      expect(() =>
        katex.renderToString(formula.latex, {
          output: "html",
          throwOnError: true,
        }),
      ).not.toThrow();
    }
  });

  it("9. keeps registered Figure and Bench sources free of SVG", () => {
    const registeredSources = [
      ...Object.values(figureRegistry),
      ...Object.values(benchRegistry),
    ].map(({ source }) => source);
    const forbiddenSvg =
      /\.svg(?:["'`])|<svg\b|["'`]svg["'`]|jsx(?:DEV)?\(\s*["'`]svg["'`]/i;

    for (const source of registeredSources) {
      expect(source).not.toMatch(forbiddenSvg);
    }
  });
});
