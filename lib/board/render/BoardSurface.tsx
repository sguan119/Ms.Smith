"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import type { Bench, BenchEvent } from "@/lib/benches/contract";

import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  COLUMN_GAP,
  COLUMN_WIDTH,
} from "../layout";
import type { BoardCatalog } from "../types";
import type { BoardStore } from "../store";
import type { StoreApi } from "zustand/vanilla";
import { BoardElementView, TextHeightMeasurer } from "./BoardElements";
import styles from "./board.module.css";
import {
  DESKTOP_BOARD_HEIGHT,
  DESKTOP_BOARD_HORIZONTAL_EXTENT,
  fitBoardViewport,
} from "./viewport";

export function BoardSurface({
  store,
  catalog,
  onBenchEvent,
  onBenchReady,
  onBenchSemanticEvent,
  onChallengePrediction,
  onChallengeVerdict,
  showBoardHistory = true,
}: {
  store: StoreApi<BoardStore>;
  catalog: BoardCatalog;
  onBenchEvent?: (benchId: string, event: BenchEvent) => void;
  onBenchReady?: (benchId: string, bench: Bench) => void;
  onBenchSemanticEvent?: (
    benchId: string,
    event: { type: string; message: string; data?: unknown },
  ) => void;
  onChallengePrediction?: (challengeId: string, optionIndex: number) => void;
  onChallengeVerdict?: (challengeId: string) => void;
  showBoardHistory?: boolean;
}) {
  const state = useStore(store);
  const frameRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({
    scaleX: 1,
    scaleY: 1,
    offsetX: 0,
  });

  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const update = () => {
      const layout = frame.closest<HTMLElement>("[data-classroom-layout]")
        ?.dataset.classroomLayout;
      if (layout === "recording") {
        setViewport({
          scaleX: frame.clientWidth / DESKTOP_BOARD_HORIZONTAL_EXTENT,
          scaleY: frame.clientHeight / DESKTOP_BOARD_HEIGHT,
          offsetX: 0,
        });
        return;
      }
      const fitted = fitBoardViewport(frame.clientWidth, frame.clientHeight);
      setViewport({
        scaleX: fitted.scale,
        scaleY: fitted.scale,
        offsetX: fitted.offsetX,
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      aria-label="Class whiteboard"
      className={`${styles.boardShell} ${
        showBoardHistory ? "" : styles.boardShellWithoutHistory
      }`}
      data-stage-expanded={Boolean(state.expandedElementId)}
    >
      <TextHeightMeasurer
        entries={catalog.entries}
        onMeasure={state.freezeTextHeight}
      />
      {state.expandedElementId ? (
        <button
          aria-label="Collapse expanded element"
          className={styles.stageShade}
          onClick={() => state.collapse(state.expandedElementId ?? undefined)}
          type="button"
        />
      ) : null}
      <div
        className={styles.boardFrame}
        ref={frameRef}
        style={{ height: BOARD_HEIGHT * viewport.scaleY }}
      >
        <div
          className={styles.boardDeck}
          style={{
            height: BOARD_HEIGHT,
            left: viewport.offsetX,
            transform: `scale(${viewport.scaleX}, ${viewport.scaleY})`,
            width: BOARD_WIDTH,
          }}
        >
          {state.boards.map((board) => {
            const visible = board.index === state.viewedBoardIndex;
            return (
              <div
                aria-hidden={!visible}
                className={`${styles.boardCanvas} ${
                  visible ? styles.boardVisible : ""
                }`}
                data-board={board.index}
                key={board.index}
                style={{
                  transform: `translateX(${(board.index - state.viewedBoardIndex) * (BOARD_WIDTH + 80)}px)`,
                }}
              >
                <div className={styles.boardRule} />
                {board.elements.map((element) => {
                  const { placement } = element;
                  return (
                    <div
                      className={styles.placement}
                      data-column={placement.column}
                      data-element-id={element.elementId}
                      key={element.instanceId}
                      style={{
                        height: placement.height,
                        left:
                          placement.column === "left"
                            ? 0
                            : COLUMN_WIDTH + COLUMN_GAP,
                        top: placement.top,
                        width: COLUMN_WIDTH,
                      }}
                    >
                      <BoardElementView
                        element={element}
                        expanded={
                          state.expandedElementId === element.elementId
                        }
                        highlight={
                          board.index === state.activeBoardIndex
                            ? state.highlight
                            : null
                        }
                        visible={visible}
                        onCollapse={() => state.collapse(element.elementId)}
                        onExpand={() => state.expand(element.elementId)}
                        onBenchEvent={onBenchEvent}
                        onBenchReady={onBenchReady}
                        onBenchSemanticEvent={onBenchSemanticEvent}
                        onChallengePrediction={onChallengePrediction}
                        onChallengeVerdict={onChallengeVerdict}
                      />
                    </div>
                  );
                })}
                {board.elements.length === 0 ? (
                  <div className={styles.emptyBoard}>
                    <span>Waiting for content</span>
                    <p>Semantic commands will add lesson content here</p>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
      {showBoardHistory ? (
        <nav className={styles.thumbnailStrip} aria-label="Board history">
          {state.boards.map((board) => {
            const viewed = board.index === state.viewedBoardIndex;
            const active = board.index === state.activeBoardIndex;
            return (
              <button
                aria-current={viewed}
                className={viewed ? styles.activeThumbnail : ""}
                data-active-board={active}
                key={board.index}
                onClick={() => state.viewBoard(board.index)}
                type="button"
              >
                <span className={styles.thumbnailPreview} aria-hidden>
                  {board.elements.map(({ instanceId, placement }) => (
                    <i
                      key={instanceId}
                      style={{
                        height: `${Math.max(4, (placement.height / BOARD_HEIGHT) * 46)}px`,
                        left: placement.column === "left" ? 7 : 40,
                        top: `${7 + (placement.top / BOARD_HEIGHT) * 46}px`,
                      }}
                    />
                  ))}
                </span>
                <span className={styles.thumbnailTitle}>
                  Board {board.index + 1}
                </span>
                <small>
                  {board.elements.length}{" "}
                  {board.elements.length === 1 ? "element" : "elements"}
                </small>
                {active ? <b>Active board</b> : null}
              </button>
            );
          })}
          <span
            aria-label="New board placeholder"
            className={styles.newBoardPlaceholder}
          >
            ↓
          </span>
        </nav>
      ) : null}
    </section>
  );
}
