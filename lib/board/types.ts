import type {
  BenchRef,
  FigureRef,
  JsonValue,
  LessonPack,
} from "@/lib/lesson/types";

export type Column = "left" | "right";

export type ElementKind =
  | "note"
  | "formula"
  | "challenge"
  | "takeaway"
  | "figure"
  | "bench";

type ElementBase = {
  instanceId: string;
  elementId: string;
  height: number;
};

export type NoteElement = ElementBase & {
  type: "note";
  text: string;
};

export type TakeawayElement = ElementBase & {
  type: "takeaway";
  text: string;
};

export type FormulaElement = ElementBase & {
  type: "formula";
  latex: string;
  label: string;
  note?: string;
};

export type ChallengeElement = ElementBase & {
  type: "challenge";
  benchId: string;
  task: string;
  prediction: {
    stem: string;
    options: Array<{ text: string; misconceptionId: string | null }>;
  };
  verdict: {
    predicateId: string;
    description: string;
  };
  selectedOption?: number;
  verdictResult?: "pass" | "fail";
  attemptsUsed?: number;
};

export type FigureElement = ElementBase & {
  type: "figure";
  component: FigureRef["component"];
  props?: JsonValue;
  caption?: string;
  expandable: boolean;
};

export type BenchElement = ElementBase & {
  type: "bench";
  component: BenchRef["component"];
  declaredState: JsonValue;
  presetId?: string;
  expandable: boolean;
};

export type BoardElement =
  | NoteElement
  | FormulaElement
  | ChallengeElement
  | TakeawayElement
  | FigureElement
  | BenchElement;

export type ElementBox = {
  id: string;
  height: number;
  kind?: "element";
};

export type BoardBreakBox = {
  id: string;
  kind: "board_break";
};

export type Box = ElementBox | BoardBreakBox;

export type Placement = {
  id: string;
  board: number;
  column: Column;
  top: number;
  height: number;
};

export type Highlight = {
  elementId: string;
  instanceId?: string;
  part?: string;
} | null;

export type AppendEntry =
  | {
      kind: "element";
      sequence: number;
      element: BoardElement;
    }
  | {
      kind: "board_break";
      sequence: number;
    };

export type Board = {
  index: number;
  elements: Array<BoardElement & { placement: Placement }>;
};

export type BoardLogEntry = {
  sequence: number;
  command:
    | "board_add"
    | "board_highlight"
    | "board_clear_highlight"
    | "board_break"
    | "erase"
    | "expand"
    | "collapse";
  status: "applied" | "discarded";
  detail: string;
};

export type BoardState = {
  lessonId: LessonPack["id"];
  appendLog: AppendEntry[];
  boards: Board[];
  activeBoardIndex: number;
  viewedBoardIndex: number;
  highlight: Highlight;
  expandedElementId: string | null;
  measuredTextHeights: Record<string, number>;
  logs: BoardLogEntry[];
  nextSequence: number;
};

export type BoardSnapshot = Omit<BoardState, "logs">;

export type BoardCatalogEntry =
  | Omit<NoteElement, "instanceId" | "height">
  | Omit<TakeawayElement, "instanceId" | "height">
  | Omit<FormulaElement, "instanceId" | "height">
  | Omit<
      ChallengeElement,
      | "instanceId"
      | "height"
      | "selectedOption"
      | "verdictResult"
      | "attemptsUsed"
    >
  | Omit<FigureElement, "instanceId" | "height">
  | Omit<BenchElement, "instanceId" | "height">;

export type BoardCatalog = {
  lessonId: string;
  entries: ReadonlyMap<string, BoardCatalogEntry>;
  componentAspects: Readonly<Record<string, number>>;
};

export type BoardAction =
  | { type: "freeze_text_height"; elementId: string; height: number }
  | {
      type: "set_challenge_prediction";
      elementId: string;
      optionIndex: number;
    }
  | {
      type: "set_challenge_verdict";
      elementId: string;
      result: "pass" | "fail";
    }
  | {
      type: "set_bench_declared_state";
      elementId: string;
      declaredState: JsonValue;
      presetId?: string;
    }
  | { type: "board_add"; elementId: string }
  | { type: "board_highlight"; elementId: string; part?: string }
  | { type: "board_clear_highlight" }
  | { type: "board_break" }
  | { type: "erase"; elementId: string }
  | { type: "expand"; elementId: string }
  | { type: "collapse"; elementId?: string }
  | { type: "view_board"; boardIndex: number };
