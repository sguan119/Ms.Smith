import type { BoardSnapshot } from "@/lib/board/types";

import {
  stageManagerSnapshotSchema,
  type StageManagerSnapshot,
} from "./types";

export const CLASS_SNAPSHOT_KEY = "concept-lab:class-snapshot:v1";
export const PERSIST_THROTTLE_MS = 250;

export type ClassSnapshot = {
  version: 1;
  board: BoardSnapshot;
  stageManager: StageManagerSnapshot;
};

export function parseClassSnapshot(value: string | null): ClassSnapshot | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as {
      version?: unknown;
      board?: unknown;
      stageManager?: unknown;
    };
    const stageManager = stageManagerSnapshotSchema.safeParse(
      parsed.stageManager,
    );
    if (parsed.version !== 1 || !parsed.board || !stageManager.success) {
      return null;
    }
    return {
      version: 1,
      board: parsed.board as BoardSnapshot,
      stageManager: stageManager.data,
    };
  } catch {
    return null;
  }
}

export function createThrottledPersistence(
  write: (serialized: string) => void,
): {
  schedule(snapshot: ClassSnapshot): void;
  flush(): void;
  dispose(): void;
} {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: ClassSnapshot | null = null;
  const flush = () => {
    if (!pending) return;
    write(JSON.stringify(pending));
    pending = null;
    if (timer) clearTimeout(timer);
    timer = null;
  };
  return {
    schedule(snapshot) {
      pending = snapshot;
      if (!timer) timer = setTimeout(flush, PERSIST_THROTTLE_MS);
    },
    flush,
    dispose() {
      flush();
    },
  };
}
