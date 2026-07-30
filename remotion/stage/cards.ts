import { BOARD_HEIGHT, ELEMENT_GAP } from "../theme";

export type Column = "left" | "right";

export type Card = {
  id: string;
  /** Virtual-coordinate height, same units the product's packer uses. */
  height: number;
} & (
  | { kind: "note" | "takeaway"; eyebrow: string; text: string }
  | { kind: "formula"; label: string; math: string; note: string }
  | { kind: "figure"; caption: string }
  | { kind: "challenge"; stem: string; options: string[] }
);

export type PlacedCard = Card & { column: Column; top: number };

/**
 * The same newspaper flow as lib/board/layout.ts, reduced to one board: fill the
 * left column top to bottom, then the right. Copied rather than imported because
 * the product's module reaches through the `@/` alias into lesson types that the
 * Remotion bundler has no reason to pull in.
 */
export const placeCards = (cards: Card[]): PlacedCard[] => {
  const placed: PlacedCard[] = [];
  let column: Column = "left";
  let top = 0;

  for (const card of cards) {
    if (top > 0 && top + card.height > BOARD_HEIGHT) {
      // A second overflow would start board 2; the intro script fits one board.
      if (column === "right") break;
      column = "right";
      top = 0;
    }
    placed.push({ ...card, column, top });
    top += card.height + ELEMENT_GAP;
  }

  return placed;
};

// What Ms. Smith puts up while she talks. Content is the real ml-optimization lesson
// (content/lessons/ml-optimization.lesson-pack.json), trimmed to card length.
export const INTRO_CARDS: Card[] = [
  {
    id: "phenomenon",
    kind: "note",
    height: 120,
    eyebrow: "observed",
    text: "One learning rate settles a round bowl in a few steps, and rattles down a narrow canyon.",
  },
  {
    id: "update",
    kind: "formula",
    height: 118,
    label: "gradient descent",
    math: "θ ← θ − η ∇L(θ)",
    note: "η is how big a step you take.",
  },
  {
    id: "eigen",
    kind: "formula",
    height: 118,
    label: "along one direction",
    math: "z′ = (1 − ηλ) z",
    note: "Every step multiplies your distance from the floor.",
  },
  {
    id: "canyon",
    kind: "figure",
    height: 186,
    caption: "In the canyon: it bounces across, and barely moves along.",
  },
  {
    id: "stability",
    kind: "formula",
    height: 104,
    label: "stable when",
    math: "0 < η < 2 / λ",
    note: "λ is the curvature of the steepest direction.",
  },
  {
    id: "predict",
    kind: "challenge",
    height: 196,
    stem: "Double η. What happens in the canyon?",
    options: [
      "It rattles harder, then still converges",
      "It diverges — loss goes to the roof",
    ],
  },
  {
    id: "takeaway",
    kind: "takeaway",
    height: 152,
    eyebrow: "takeaway",
    text: "Don't just shrink η. Momentum changes the dynamics; preconditioning changes the geometry.",
  },
];
