import { z } from "zod";

import type { FigureRegistration } from "./contract";
import {
  ConditionNumberFigure,
  EigenDirectionFigure,
  MultiplierRegimeFigure,
  PreconditioningGeometryFigure,
} from "./Figures";

export const conditionNumberPropsSchema = z
  .object({
    kappas: z.array(z.number().positive()).min(1),
    stepBudget: z.number().int().positive(),
  })
  .strict();

export const figureRegistry: Readonly<Record<string, FigureRegistration>> =
  Object.freeze({
    "eigen-direction": {
      component: EigenDirectionFigure,
      propsSchema: z.undefined(),
      parts: [
        "eigen-fast",
        "eigen-slow",
        "grad-fast-component",
        "grad-slow-component",
      ],
      expandable: true,
      source: "lib/figures/Figures.tsx",
    },
    "multiplier-regime": {
      component: MultiplierRegimeFigure,
      propsSchema: z.undefined(),
      parts: ["monotone", "oscillatory", "critical", "divergent"],
      expandable: true,
      source: "lib/figures/Figures.tsx",
    },
    "condition-number-compare": {
      component: ConditionNumberFigure,
      propsSchema: conditionNumberPropsSchema,
      parts: ["kappa-1", "kappa-5", "kappa-20"],
      expandable: true,
      source: "lib/figures/Figures.tsx",
    },
    "preconditioning-geometry": {
      component: PreconditioningGeometryFigure,
      propsSchema: z.undefined(),
      parts: [
        "original-geometry",
        "transform",
        "whitened-geometry",
        "update-directions",
      ],
      expandable: true,
      source: "lib/figures/Figures.tsx",
    },
  });
