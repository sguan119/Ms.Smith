"use client";

import { useMemo } from "react";

import lessonPackJson from "@/content/lessons/ml-optimization.lesson-pack.json";
import { buildBoardCatalog } from "@/lib/board/catalog";
import { BoardSurface } from "@/lib/board/render";
import { createBoardStore } from "@/lib/board/store";
import { lessonPackSchema } from "@/lib/lesson/types";

export function ClassroomBoard() {
  const catalog = useMemo(
    () => buildBoardCatalog(lessonPackSchema.parse(lessonPackJson)),
    [],
  );
  const store = useMemo(() => createBoardStore(catalog), [catalog]);
  return <BoardSurface catalog={catalog} store={store} />;
}
