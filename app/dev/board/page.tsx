"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "zustand";

import lessonPackJson from "@/content/lessons/ml-optimization.lesson-pack.json";
import { buildBoardCatalog } from "@/lib/board/catalog";
import { BoardSurface } from "@/lib/board/render";
import { createBoardStore } from "@/lib/board/store";
import type { BoardAction, Placement } from "@/lib/board/types";
import { lessonPackSchema } from "@/lib/lesson/types";

import styles from "./replay.module.css";

type ScriptStep = {
  label: string;
  action: BoardAction;
};

const SCRIPT: ScriptStep[] = [
  { label: "Formula", action: { type: "board_add", elementId: "gd-update" } },
  {
    label: "Key-point note",
    action: { type: "board_add", elementId: "kp-oscillation-has-structure" },
  },
  {
    label: "Challenge with fixed verdict slot",
    action: { type: "board_add", elementId: "ch-find-max-eta" },
  },
  {
    label: "Takeaway",
    action: { type: "board_add", elementId: "takeaway-1" },
  },
  {
    label: "Figure",
    action: { type: "board_add", elementId: "fig-eigen-direction" },
  },
  {
    label: "Live bench",
    action: { type: "board_add", elementId: "quadratic-optimizer" },
  },
  {
    label: "Highlight bench part",
    action: {
      type: "board_highlight",
      elementId: "quadratic-optimizer",
      part: "ball",
    },
  },
  {
    label: "Expand without moving slot",
    action: { type: "expand", elementId: "quadratic-optimizer" },
  },
  {
    label: "Collapse",
    action: { type: "collapse", elementId: "quadratic-optimizer" },
  },
  {
    label: "Add correction candidate",
    action: { type: "board_add", elementId: "note-incident-card" },
  },
  {
    label: "Erase tail",
    action: { type: "erase", elementId: "note-incident-card" },
  },
  {
    label: "Append replacement",
    action: { type: "board_add", elementId: "kp-three-goals" },
  },
  { label: "Explicit board break", action: { type: "board_break" } },
  {
    label: "Rejected cross-board highlight",
    action: {
      type: "board_highlight",
      elementId: "fig-eigen-direction",
    },
  },
  {
    label: "New-board takeaway",
    action: { type: "board_add", elementId: "takeaway-5" },
  },
];

export default function BoardReplayPage() {
  const catalog = useMemo(
    () => buildBoardCatalog(lessonPackSchema.parse(lessonPackJson)),
    [],
  );
  const store = useMemo(() => createBoardStore(catalog), [catalog]);
  const state = useStore(store);
  const [cursor, setCursor] = useState(0);
  const [running, setRunning] = useState(false);
  const [movementViolation, setMovementViolation] = useState<string | null>(null);
  const committed = useRef(new Map<string, Placement>());

  useEffect(() => {
    const unsubscribe = store.subscribe((next) => {
      for (const board of next.boards) {
        for (const element of board.elements) {
          const previous = committed.current.get(element.instanceId);
          if (previous && JSON.stringify(previous) !== JSON.stringify(element.placement)) {
            setMovementViolation(element.instanceId);
          } else if (!previous) {
            committed.current.set(element.instanceId, element.placement);
          }
        }
      }
    });
    return unsubscribe;
  }, [store]);

  useEffect(() => {
    if (!running || cursor >= SCRIPT.length) return;
    const timer = window.setTimeout(
      () => {
        store.getState().dispatch(SCRIPT[cursor].action);
        setCursor((value) => value + 1);
      },
      cursor === 0 ? 550 : 420,
    );
    return () => window.clearTimeout(timer);
  }, [cursor, running, store]);

  useEffect(() => {
    if (cursor >= SCRIPT.length) setRunning(false);
  }, [cursor]);

  return (
    <main className={styles.page}>
      <header>
        <div>
          <span>Developer verification</span>
          <h1>Whiteboard scripted replay</h1>
        </div>
        <div className={styles.status}>
          <b data-status={movementViolation ? "fail" : "pass"}>
            {movementViolation
              ? `Movement detected: ${movementViolation}`
              : "Placed elements stable"}
          </b>
          <span>
            {Math.min(cursor, SCRIPT.length)} / {SCRIPT.length} commands
          </span>
        </div>
      </header>

      <section className={styles.workspace}>
        <BoardSurface catalog={catalog} store={store} />
        <aside>
          <h2>Semantic command log</h2>
          <ol>
            {SCRIPT.map((step, index) => (
              <li
                data-state={
                  index < cursor ? "done" : index === cursor ? "next" : "pending"
                }
                key={`${step.label}-${index}`}
              >
                <span>{step.label}</span>
                <code>{step.action.type}</code>
              </li>
            ))}
          </ol>
          <div className={styles.controls}>
            <button
              disabled={cursor !== 0}
              onClick={() => {
                setRunning(false);
                for (const step of SCRIPT.slice(0, 6)) {
                  store.getState().dispatch(step.action);
                }
                setCursor(6);
              }}
              type="button"
            >
              Bench gate
            </button>
            <button
              disabled={cursor >= SCRIPT.length}
              onClick={() => setRunning((value) => !value)}
              type="button"
            >
              {running ? "Pause" : "Resume"}
            </button>
            <button
              disabled={cursor >= SCRIPT.length}
              onClick={() => {
                setRunning(false);
                for (const step of SCRIPT.slice(cursor)) {
                  store.getState().dispatch(step.action);
                }
                setCursor(SCRIPT.length);
              }}
              type="button"
            >
              Run to end
            </button>
            <button
              onClick={() => state.viewBoard(state.activeBoardIndex)}
              type="button"
            >
              View active
            </button>
          </div>
          <h2>Store log</h2>
          <ul className={styles.storeLog}>
            {state.logs.slice(-7).map((entry) => (
              <li data-status={entry.status} key={entry.sequence}>
                <b>{entry.command}</b>
                <span>{entry.detail}</span>
              </li>
            ))}
          </ul>
        </aside>
      </section>
    </main>
  );
}
