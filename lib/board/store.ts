import { createStore, type StoreApi } from "zustand/vanilla";

import { fixedComponentHeight } from "./catalog";
import { BOARD_HEIGHT, ELEMENT_GAP, packDetailed } from "./layout";
import type {
  AppendEntry,
  Board,
  BoardAction,
  BoardCatalog,
  BoardElement,
  BoardLogEntry,
  BoardSnapshot,
  BoardState,
} from "./types";

const FALLBACK_TEXT_HEIGHTS = {
  note: 124,
  formula: 146,
  challenge: 336,
  takeaway: 124,
} as const;

function appendLogEntry(
  state: BoardState,
  command: BoardLogEntry["command"],
  status: BoardLogEntry["status"],
  detail: string,
): Pick<BoardState, "logs" | "nextSequence"> {
  return {
    logs: [
      ...state.logs,
      { sequence: state.nextSequence, command, status, detail },
    ],
    nextSequence: state.nextSequence + 1,
  };
}

function boxesFromAppendLog(appendLog: AppendEntry[]) {
  return appendLog.map((entry) =>
    entry.kind === "board_break"
      ? ({ id: `break-${entry.sequence}`, kind: "board_break" as const })
      : ({
          id: entry.element.instanceId,
          height: entry.element.height,
          kind: "element" as const,
        }),
  );
}

function deriveBoards(appendLog: AppendEntry[]): {
  boards: Board[];
  activeBoardIndex: number;
} {
  const layout = packDetailed(boxesFromAppendLog(appendLog));
  const elements = new Map(
    appendLog
      .filter((entry): entry is Extract<AppendEntry, { kind: "element" }> =>
        entry.kind === "element",
      )
      .map((entry) => [entry.element.instanceId, entry.element]),
  );
  const boards: Board[] = Array.from(
    { length: layout.boardCount },
    (_, index) => ({ index, elements: [] }),
  );
  for (const placement of layout.placements) {
    const element = elements.get(placement.id);
    if (element) boards[placement.board].elements.push({ ...element, placement });
  }
  return { boards, activeBoardIndex: layout.activeBoard };
}

function withDerivedBoards(
  state: BoardState,
  appendLog: AppendEntry[],
): BoardState {
  const derived = deriveBoards(appendLog);
  return {
    ...state,
    appendLog,
    boards: derived.boards,
    activeBoardIndex: derived.activeBoardIndex,
    viewedBoardIndex: derived.activeBoardIndex,
  };
}

export function createInitialBoardState(lessonId: string): BoardState {
  return {
    lessonId,
    appendLog: [],
    boards: [{ index: 0, elements: [] }],
    activeBoardIndex: 0,
    viewedBoardIndex: 0,
    highlight: null,
    expandedElementId: null,
    measuredTextHeights: {},
    logs: [],
    nextSequence: 1,
  };
}

function resolveElement(
  state: BoardState,
  catalog: BoardCatalog,
  elementId: string,
): BoardElement | null {
  const entry = catalog.entries.get(elementId);
  if (!entry) return null;
  const componentHeight = fixedComponentHeight(entry, catalog);
  const height =
    componentHeight ??
    state.measuredTextHeights[elementId] ??
    FALLBACK_TEXT_HEIGHTS[entry.type as keyof typeof FALLBACK_TEXT_HEIGHTS];
  if (!height || height <= 0 || height > BOARD_HEIGHT) return null;

  return {
    ...entry,
    instanceId: `${elementId}@${state.nextSequence}`,
    height,
  } as BoardElement;
}

function activeElement(
  state: BoardState,
  elementId: string,
): (BoardElement & { placement: { board: number } }) | undefined {
  return state.boards[state.activeBoardIndex]?.elements.find(
    (element) =>
      element.elementId === elementId || element.instanceId === elementId,
  );
}

function viewedElement(
  state: BoardState,
  elementId: string,
): (BoardElement & { placement: { board: number } }) | undefined {
  return state.boards[state.viewedBoardIndex]?.elements.find(
    (element) =>
      element.elementId === elementId || element.instanceId === elementId,
  );
}

export function reduceBoard(
  state: BoardState,
  action: BoardAction,
  catalog: BoardCatalog,
): BoardState {
  switch (action.type) {
    case "set_challenge_prediction":
    case "set_challenge_verdict":
    case "set_bench_declared_state": {
      let changed = false;
      const appendLog = state.appendLog.map((entry) => {
        if (entry.kind !== "element" || entry.element.elementId !== action.elementId) {
          return entry;
        }
        if (
          action.type === "set_challenge_prediction" &&
          entry.element.type === "challenge" &&
          action.optionIndex >= 0 &&
          action.optionIndex < entry.element.prediction.options.length
        ) {
          changed = true;
          return {
            ...entry,
            element: {
              ...entry.element,
              selectedOption: action.optionIndex,
              verdictResult: undefined,
            },
          };
        }
        if (
          action.type === "set_challenge_verdict" &&
          entry.element.type === "challenge"
        ) {
          changed = true;
          return {
            ...entry,
            element: {
              ...entry.element,
              verdictResult: action.result,
              attemptsUsed: Math.min(3, (entry.element.attemptsUsed ?? 0) + 1),
            },
          };
        }
        if (
          action.type === "set_bench_declared_state" &&
          entry.element.type === "bench"
        ) {
          changed = true;
          return {
            ...entry,
            element: {
              ...entry.element,
              declaredState: action.declaredState,
              ...(action.presetId
                ? { presetId: action.presetId }
                : { presetId: undefined }),
            },
          };
        }
        return entry;
      });
      if (!changed) return state;
      return {
        ...withDerivedBoards(state, appendLog),
        viewedBoardIndex: state.viewedBoardIndex,
      };
    }
    case "freeze_text_height": {
      if (
        state.measuredTextHeights[action.elementId] !== undefined ||
        !Number.isFinite(action.height) ||
        action.height <= 0 ||
        action.height > BOARD_HEIGHT
      ) {
        return state;
      }
      return {
        ...state,
        measuredTextHeights: {
          ...state.measuredTextHeights,
          [action.elementId]: action.height,
        },
      };
    }
    case "board_add": {
      const element = resolveElement(state, catalog, action.elementId);
      if (!element) {
        return {
          ...state,
          ...appendLogEntry(
            state,
            "board_add",
            "discarded",
            `unknown or unplaceable element: ${action.elementId}`,
          ),
        };
      }
      const appendLog: AppendEntry[] = [
        ...state.appendLog,
        { kind: "element", sequence: state.nextSequence, element },
      ];
      const next = withDerivedBoards(state, appendLog);
      const highlight =
        state.highlight &&
        activeElement(
          next,
          state.highlight.instanceId ?? state.highlight.elementId,
        )
          ? state.highlight
          : null;
      const discardedHighlight =
        state.highlight && !highlight
          ? `; discarded historical highlight ${state.highlight.elementId}`
          : "";
      return {
        ...next,
        highlight,
        ...appendLogEntry(
          state,
          "board_add",
          "applied",
          `added ${action.elementId}${discardedHighlight}`,
        ),
      };
    }
    case "board_break": {
      const appendLog: AppendEntry[] = [
        ...state.appendLog,
        { kind: "board_break", sequence: state.nextSequence },
      ];
      const next = withDerivedBoards(state, appendLog);
      return {
        ...next,
        highlight: null,
        expandedElementId: null,
        ...appendLogEntry(state, "board_break", "applied", "started a new board"),
      };
    }
    case "erase": {
      const tail = state.appendLog.at(-1);
      if (
        !tail ||
        tail.kind !== "element" ||
        tail.element.elementId !== action.elementId
      ) {
        return {
          ...state,
          ...appendLogEntry(
            state,
            "erase",
            "discarded",
            `erase is tail-only: ${action.elementId}`,
          ),
        };
      }
      const next = withDerivedBoards(state, state.appendLog.slice(0, -1));
      return {
        ...next,
        highlight:
          state.highlight?.instanceId === tail.element.instanceId ||
          (!state.highlight?.instanceId &&
            state.highlight?.elementId === tail.element.elementId)
            ? null
            : state.highlight,
        expandedElementId:
          state.expandedElementId === tail.element.elementId
            ? null
            : state.expandedElementId,
        ...appendLogEntry(
          state,
          "erase",
          "applied",
          `erased ${action.elementId}`,
        ),
      };
    }
    case "board_highlight": {
      const element = activeElement(state, action.elementId);
      if (!element) {
        return {
          ...state,
          ...appendLogEntry(
            state,
            "board_highlight",
            "discarded",
            `highlight target is not on active board: ${action.elementId}`,
          ),
        };
      }
      return {
        ...state,
        highlight: {
          elementId: action.elementId,
          instanceId: element.instanceId,
          ...(action.part ? { part: action.part } : {}),
        },
        ...appendLogEntry(
          state,
          "board_highlight",
          "applied",
          `highlighted ${action.elementId}${action.part ? `/${action.part}` : ""}`,
        ),
      };
    }
    case "board_clear_highlight":
      return {
        ...state,
        highlight: null,
        ...appendLogEntry(
          state,
          "board_clear_highlight",
          "applied",
          "cleared highlight",
        ),
      };
    case "expand": {
      const element = viewedElement(state, action.elementId);
      if (!element || !("expandable" in element) || !element.expandable) {
        return {
          ...state,
          ...appendLogEntry(
            state,
            "expand",
            "discarded",
            `element cannot expand: ${action.elementId}`,
          ),
        };
      }
      return {
        ...state,
        expandedElementId: element.elementId,
        ...appendLogEntry(
          state,
          "expand",
          "applied",
          `expanded ${element.elementId}`,
        ),
      };
    }
    case "collapse": {
      if (
        action.elementId &&
        state.expandedElementId !== action.elementId
      ) {
        return {
          ...state,
          ...appendLogEntry(
            state,
            "collapse",
            "discarded",
            `element is not expanded: ${action.elementId}`,
          ),
        };
      }
      return {
        ...state,
        expandedElementId: null,
        ...appendLogEntry(state, "collapse", "applied", "collapsed stage"),
      };
    }
    case "view_board": {
      if (
        action.boardIndex < 0 ||
        action.boardIndex >= state.boards.length
      ) {
        return state;
      }
      return { ...state, viewedBoardIndex: action.boardIndex };
    }
  }
}

export type BoardStore = BoardState & {
  dispatch: (action: BoardAction) => void;
  boardAdd: (elementId: string) => void;
  boardHighlight: (elementId: string, part?: string) => void;
  boardClearHighlight: () => void;
  boardBreak: () => void;
  erase: (elementId: string) => void;
  expand: (elementId: string) => void;
  collapse: (elementId?: string) => void;
  viewBoard: (boardIndex: number) => void;
  freezeTextHeight: (elementId: string, height: number) => void;
  setChallengePrediction: (elementId: string, optionIndex: number) => void;
  setChallengeVerdict: (elementId: string, result: "pass" | "fail") => void;
  setBenchDeclaredState: (
    elementId: string,
    declaredState: import("@/lib/lesson/types").JsonValue,
    presetId?: string,
  ) => void;
};

export function createBoardStore(
  catalog: BoardCatalog,
  restored?: BoardSnapshot,
): StoreApi<BoardStore> {
  const initial = restored
    ? restoreBoardSnapshot(restored, catalog)
    : createInitialBoardState(catalog.lessonId);
  return createStore<BoardStore>((set) => {
    const dispatch = (action: BoardAction) =>
      set((state) => ({
        ...reduceBoard(state, action, catalog),
        dispatch: state.dispatch,
        boardAdd: state.boardAdd,
        boardHighlight: state.boardHighlight,
        boardClearHighlight: state.boardClearHighlight,
        boardBreak: state.boardBreak,
        erase: state.erase,
        expand: state.expand,
        collapse: state.collapse,
        viewBoard: state.viewBoard,
        freezeTextHeight: state.freezeTextHeight,
        setChallengePrediction: state.setChallengePrediction,
        setChallengeVerdict: state.setChallengeVerdict,
        setBenchDeclaredState: state.setBenchDeclaredState,
      }));
    return {
      ...initial,
      dispatch,
      boardAdd: (elementId) => dispatch({ type: "board_add", elementId }),
      boardHighlight: (elementId, part) =>
        dispatch({ type: "board_highlight", elementId, ...(part ? { part } : {}) }),
      boardClearHighlight: () => dispatch({ type: "board_clear_highlight" }),
      boardBreak: () => dispatch({ type: "board_break" }),
      erase: (elementId) => dispatch({ type: "erase", elementId }),
      expand: (elementId) => dispatch({ type: "expand", elementId }),
      collapse: (elementId) => dispatch({ type: "collapse", elementId }),
      viewBoard: (boardIndex) => dispatch({ type: "view_board", boardIndex }),
      freezeTextHeight: (elementId, height) =>
        dispatch({ type: "freeze_text_height", elementId, height }),
      setChallengePrediction: (elementId, optionIndex) =>
        dispatch({ type: "set_challenge_prediction", elementId, optionIndex }),
      setChallengeVerdict: (elementId, result) =>
        dispatch({ type: "set_challenge_verdict", elementId, result }),
      setBenchDeclaredState: (elementId, declaredState, presetId) =>
        dispatch({
          type: "set_bench_declared_state",
          elementId,
          declaredState,
          ...(presetId ? { presetId } : {}),
        }),
    };
  });
}

export function boardSnapshot(state: BoardState): BoardSnapshot {
  const { logs: _logs, ...snapshot } = state;
  return snapshot;
}

export function serializeBoardState(state: BoardState): string {
  return JSON.stringify(boardSnapshot(state));
}

export function restoreBoardSnapshot(
  snapshot: BoardSnapshot,
  catalog: BoardCatalog,
): BoardState {
  if (snapshot.lessonId !== catalog.lessonId) {
    return createInitialBoardState(catalog.lessonId);
  }
  const derived = deriveBoards(snapshot.appendLog);
  return {
    ...snapshot,
    ...derived,
    viewedBoardIndex: Math.min(
      Math.max(0, snapshot.viewedBoardIndex),
      derived.boards.length - 1,
    ),
    logs: [],
  };
}

export function deserializeBoardState(
  serialized: string,
  catalog: BoardCatalog,
): BoardState {
  return restoreBoardSnapshot(JSON.parse(serialized) as BoardSnapshot, catalog);
}

export const BOARD_STORE_CONSTANTS = { BOARD_HEIGHT, ELEMENT_GAP };
