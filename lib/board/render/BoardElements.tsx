"use client";

import katex from "katex";
import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import { benchRegistry } from "@/lib/benches/registry";
import type { Bench, BenchEvent } from "@/lib/benches/contract";
import { quadraticDeclaredStateSchema } from "@/lib/benches/quadratic-optimizer/schema";
import { figureRegistry } from "@/lib/figures/registry";

import type {
  BoardCatalogEntry,
  BoardElement,
  Highlight,
} from "../types";
import styles from "./board.module.css";

type ElementProps = {
  element: BoardElement;
  highlight: Highlight;
  onBenchEvent?: (benchId: string, event: BenchEvent) => void;
  onBenchReady?: (benchId: string, bench: Bench) => void;
  onBenchSemanticEvent?: (
    benchId: string,
    event: { type: string; message: string; data?: unknown },
  ) => void;
  onChallengePrediction?: (challengeId: string, optionIndex: number) => void;
  onChallengeVerdict?: (challengeId: string) => void;
};

function Card({
  children,
  kind,
  highlighted,
  measurement = false,
}: {
  children: ReactNode;
  kind: string;
  highlighted: boolean;
  measurement?: boolean;
}) {
  return (
    <article
      className={`${styles.card} ${styles[kind]} ${
        highlighted ? styles.highlighted : ""
      } ${measurement ? styles.measurementCard : ""}`}
    >
      {highlighted ? (
        <span className={styles.highlightBadge}>highlighting</span>
      ) : null}
      {children}
    </article>
  );
}

function isElementHighlighted(
  highlight: ElementProps["highlight"],
  element: BoardElement,
) {
  return highlight?.instanceId
    ? highlight.instanceId === element.instanceId
    : highlight?.elementId === element.elementId;
}

export function NoteCard({
  element,
  highlight,
}: ElementProps & { element: Extract<BoardElement, { type: "note" }> }) {
  return (
    <Card kind="note" highlighted={isElementHighlighted(highlight, element)}>
      <span className={styles.eyebrow}>Key point · {element.elementId}</span>
      <p>{element.text}</p>
    </Card>
  );
}

export function TakeawayCard({
  element,
  highlight,
}: ElementProps & { element: Extract<BoardElement, { type: "takeaway" }> }) {
  return (
    <Card
      kind="takeaway"
      highlighted={isElementHighlighted(highlight, element)}
    >
      <span className={styles.eyebrow}>Takeaway · {element.elementId}</span>
      <p>{element.text}</p>
    </Card>
  );
}

function FormulaBody({
  latex,
  label,
  note,
}: {
  latex: string;
  label: string;
  note?: string;
}) {
  let rendered: string | null = null;
  try {
    rendered = katex.renderToString(latex, {
      displayMode: true,
      output: "html",
      throwOnError: true,
    });
  } catch {
    rendered = null;
  }
  return (
    <>
      <span className={styles.eyebrow}>{label}</span>
      {rendered ? (
        <div
          className={styles.formulaMath}
          // KaTeX owns this trusted output. Lesson-pack validation forbids markup.
          dangerouslySetInnerHTML={{ __html: rendered }}
        />
      ) : (
        <pre className={styles.formulaFallback}>{latex}</pre>
      )}
      {note ? <p className={styles.subtle}>{note}</p> : null}
    </>
  );
}

export function FormulaCard({
  element,
  highlight,
}: ElementProps & { element: Extract<BoardElement, { type: "formula" }> }) {
  return (
    <Card
      kind="formula"
      highlighted={isElementHighlighted(highlight, element)}
    >
      <FormulaBody
        latex={element.latex}
        label={`Formula · ${element.elementId}`}
        note={element.note}
      />
    </Card>
  );
}

function ChallengeBody({
  challengeId,
  prediction,
  task,
  verdict,
  selection,
  result,
  attemptsUsed = 0,
  onSelect,
  onCheck,
}: Pick<
  Extract<BoardElement, { type: "challenge" }>,
  "prediction" | "task" | "verdict"
> & {
  challengeId?: string;
  selection?: number;
  result?: "pass" | "fail";
  attemptsUsed?: number;
  onSelect?: (optionIndex: number) => void;
  onCheck?: () => void;
}) {
  const answerStatus =
    selection === undefined ? "awaiting answer" : "answered";

  return (
    <>
      <section
        className={styles.challengePrediction}
        data-challenge-part="prediction"
      >
        <div className={styles.challengeHeading}>
          <div>
            <span className={styles.eyebrow}>1 · Predict</span>
            {challengeId ? (
              <span className={styles.challengeId}>{challengeId}</span>
            ) : null}
          </div>
          <div className={styles.challengeMeta}>
             <span className={styles.challengeStatus}>
               {attemptsUsed >= 3
                 ? "attempts exhausted"
                 : result === "pass"
                   ? "completed"
                   : answerStatus}
             </span>
            <div
              aria-label={`${Math.max(0, 3 - attemptsUsed)} attempts left`}
              className={styles.attempts}
            >
              {[0, 1, 2].map((attempt) => (
                <i
                  className={
                    attempt < attemptsUsed
                      ? styles.attemptUsed
                      : ""
                  }
                  key={attempt}
                />
              ))}
              <span>{Math.max(0, 3 - attemptsUsed)} attempts left</span>
            </div>
          </div>
        </div>
        <p>{prediction.stem}</p>
        <div className={styles.options}>
          {prediction.options.map((option, index) => (
            <button
              aria-pressed={selection === index}
              className={selection === index ? styles.selectedOption : ""}
              disabled={attemptsUsed >= 3 || result === "pass"}
              key={option.text}
              onClick={() => onSelect?.(index)}
              type="button"
            >
              <span className={styles.optionRadio} aria-hidden>
                {selection === index ? "✓" : ""}
              </span>
              {option.text}
            </button>
          ))}
        </div>
      </section>
      <section className={styles.challengeTask} data-challenge-part="task">
        <span className={styles.eyebrow}>2 · Experiment</span>
        <p>{task}</p>
      </section>
      <section
        className={styles.challengeVerdict}
        data-challenge-part="verdict"
        data-verdict-state={result ?? "placeholder"}
        aria-live="polite"
      >
        <div>
          <span className={styles.eyebrow}>3 · Verdict</span>
          <p>
            {result
              ? `${result === "pass" ? "Pass" : "Not yet"} — ${verdict.description}`
              : `Awaiting experiment — ${verdict.description}`}
          </p>
        </div>
        <button
          disabled={
            selection === undefined || attemptsUsed >= 3 || result === "pass"
          }
          onClick={onCheck}
          type="button"
        >
          Check
        </button>
      </section>
    </>
  );
}

export function ChallengeCard({
  element,
  highlight,
  onChallengePrediction,
  onChallengeVerdict,
}: ElementProps & { element: Extract<BoardElement, { type: "challenge" }> }) {
  return (
    <Card
      kind="challenge"
      highlighted={isElementHighlighted(highlight, element)}
    >
      <ChallengeBody
        challengeId={element.elementId}
        prediction={element.prediction}
        selection={element.selectedOption}
        task={element.task}
        verdict={element.verdict}
        result={element.verdictResult}
        attemptsUsed={element.attemptsUsed}
        onCheck={() => onChallengeVerdict?.(element.elementId)}
        onSelect={(index) =>
          onChallengePrediction?.(element.elementId, index)
        }
      />
    </Card>
  );
}

function FigureVisual({
  component,
  props,
  caption,
  highlightedPart,
}: {
  component: string;
  props?: unknown;
  caption?: string;
  highlightedPart?: string;
}) {
  const registration = figureRegistry[component];
  if (!registration) {
    return <p>Unknown figure component: {component}</p>;
  }
  const FigureComponent = registration.component;
  const parsedProps = registration.propsSchema.parse(props);
  return (
    <div className={styles.figureVisual}>
      <div className={styles.figureComponent}>
        <FigureComponent
          highlightedPart={highlightedPart}
          props={parsedProps}
        />
      </div>
      <div className={styles.figureCaption}>
        <span className={styles.eyebrow}>Figure · {component}</span>
        {caption ? <p>{caption}</p> : null}
      </div>
    </div>
  );
}

function BenchVisual({
  benchId,
  component,
  initialState,
  presetId,
  highlightedPart,
  onEvent,
  onReady,
  onSemanticEvent,
}: {
  benchId: string;
  component: string;
  initialState: unknown;
  presetId?: string;
  highlightedPart?: string;
  onEvent?: (benchId: string, event: BenchEvent) => void;
  onReady?: (benchId: string, bench: Bench) => void;
  onSemanticEvent?: (
    benchId: string,
    event: { type: string; message: string; data?: unknown },
  ) => void;
}) {
  const handleEvent = useCallback(
    (event: BenchEvent) => onEvent?.(benchId, event),
    [benchId, onEvent],
  );
  const handleReady = useCallback(
    (bench: Bench) => onReady?.(benchId, bench),
    [benchId, onReady],
  );
  const handleSemanticEvent = useCallback(
    (event: { type: string; message: string; data?: unknown }) =>
      onSemanticEvent?.(benchId, event),
    [benchId, onSemanticEvent],
  );
  const registration = benchRegistry[component];
  if (!registration) return <p>Unknown bench component: {component}</p>;
  const BenchComponent = registration.component;
  return (
    <BenchComponent
      highlightedPart={highlightedPart}
      initialState={quadraticDeclaredStateSchema.parse(initialState)}
      presetId={presetId}
      onEvent={handleEvent}
      onReady={handleReady}
      onSemanticEvent={handleSemanticEvent}
    />
  );
}

function ExpandablePortal({
  element,
  expanded,
  highlighted,
  highlightedPart,
  visible,
  onCollapse,
  onExpand,
  onBenchEvent,
  onBenchReady,
  onBenchSemanticEvent,
}: {
  element: Extract<BoardElement, { type: "figure" | "bench" }>;
  expanded: boolean;
  highlighted: boolean;
  highlightedPart?: string;
  visible: boolean;
  onCollapse: () => void;
  onExpand: () => void;
  onBenchEvent?: (benchId: string, event: BenchEvent) => void;
  onBenchReady?: (benchId: string, bench: Bench) => void;
  onBenchSemanticEvent?: (
    benchId: string,
    event: { type: string; message: string; data?: unknown },
  ) => void;
}) {
  const slotRef = useRef<HTMLDivElement>(null);
  const [slotRect, setSlotRect] = useState<DOMRect | null>(null);
  const [classroomLayout, setClassroomLayout] = useState<string>();
  const declaredPresetId =
    element.type === "bench" ? element.presetId : undefined;
  const [runtimePresetId, setRuntimePresetId] = useState(declaredPresetId);

  useEffect(() => {
    setRuntimePresetId(declaredPresetId);
  }, [declaredPresetId]);
  const handleBenchEvent = useCallback(
    (benchId: string, event: BenchEvent) => {
      if (event.type === "preset") setRuntimePresetId(event.presetId);
      onBenchEvent?.(benchId, event);
    },
    [onBenchEvent],
  );

  useLayoutEffect(() => {
    const update = () => {
      if (!slotRef.current) return;
      const nextClassroomLayout = slotRef.current.closest<HTMLElement>(
        "[data-classroom-layout]",
      )?.dataset.classroomLayout;
      setClassroomLayout((current) =>
        current === nextClassroomLayout ? current : nextClassroomLayout,
      );
      const next = slotRef.current.getBoundingClientRect();
      setSlotRect((current) =>
        current &&
        Math.abs(current.left - next.left) < 0.5 &&
        Math.abs(current.top - next.top) < 0.5 &&
        Math.abs(current.width - next.width) < 0.5 &&
        Math.abs(current.height - next.height) < 0.5
          ? current
          : next,
      );
    };
    update();
    let frame = 0;
    const followForLayoutTransition = () => {
      cancelAnimationFrame(frame);
      const startedAt = performance.now();
      frame = requestAnimationFrame(function followBoardTransition(now) {
        update();
        if (now - startedAt < 3200) {
          frame = requestAnimationFrame(followBoardTransition);
        }
      });
    };
    followForLayoutTransition();
    const board = slotRef.current?.closest("[data-board]");
    const boardFrame = slotRef.current?.closest(`.${styles.boardFrame}`);
    const classroomLayout = slotRef.current?.closest(
      "[data-classroom-layout]",
    );
    const onTransitionEnd = (event: Event) => {
      if (
        !(event instanceof TransitionEvent) ||
        event.propertyName === "transform" ||
        event.propertyName === "opacity"
      ) {
        update();
      }
    };
    board?.addEventListener("transitionend", onTransitionEnd);
    board?.addEventListener("transitioncancel", onTransitionEnd);
    window.addEventListener("resize", followForLayoutTransition);
    window.addEventListener("scroll", update, true);
    const observer = new ResizeObserver(update);
    if (slotRef.current) observer.observe(slotRef.current);
    if (boardFrame) observer.observe(boardFrame);
    const layoutObserver = new MutationObserver(followForLayoutTransition);
    if (classroomLayout) {
      layoutObserver.observe(classroomLayout, {
        attributeFilter: ["data-classroom-layout"],
      });
    }
    return () => {
      cancelAnimationFrame(frame);
      board?.removeEventListener("transitionend", onTransitionEnd);
      board?.removeEventListener("transitioncancel", onTransitionEnd);
      observer.disconnect();
      layoutObserver.disconnect();
      window.removeEventListener("resize", followForLayoutTransition);
      window.removeEventListener("scroll", update, true);
    };
  }, [visible]);

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCollapse();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [expanded, onCollapse]);

  const portalStyle: CSSProperties | undefined =
    !expanded && slotRect
      ? {
          left: slotRect.left,
          top: slotRect.top,
          width: slotRect.width,
          height: slotRect.height,
        }
      : undefined;
  const content =
    element.type === "figure" ? (
      <FigureVisual
        caption={element.caption}
        component={element.component}
        highlightedPart={highlightedPart}
        props={element.props}
      />
    ) : (
      <BenchVisual
        benchId={element.elementId}
        component={element.component}
        highlightedPart={highlightedPart}
        initialState={element.declaredState}
        presetId={element.presetId}
        onEvent={handleBenchEvent}
        onReady={onBenchReady}
        onSemanticEvent={onBenchSemanticEvent}
      />
    );

  return (
    <>
      <div
        aria-label={expanded ? "Reserved original element slot" : undefined}
        className={`${styles.portalSlot} ${
          expanded ? styles.portalSlotExpanded : ""
        }`}
        ref={slotRef}
      />
      {typeof document !== "undefined"
        ? createPortal(
            <div
              aria-hidden={!visible}
              className={`${styles.portalElement} ${
                expanded ? styles.portalExpanded : ""
              } ${highlighted ? styles.highlighted : ""}`}
              data-classroom-layout={classroomLayout}
              data-element-type={element.type}
              data-stage-overlay={expanded}
              style={portalStyle}
            >
              {highlighted ? (
                <span className={styles.highlightBadge}>highlighting</span>
              ) : null}
              <header
                className={`${styles.stageHeader} ${
                  expanded ? styles.stageHeaderExpanded : ""
                }`}
              >
                {expanded ? (
                  <>
                    <div>
                      <span>Bench · {element.elementId}</span>
                      {element.type === "bench" && runtimePresetId ? (
                        <strong>preset · {runtimePresetId}</strong>
                      ) : null}
                    </div>
                    <small>ESC to collapse</small>
                  </>
                ) : null}
                <button
                  className={styles.expandButton}
                  onClick={expanded ? onCollapse : onExpand}
                  type="button"
                >
                  {expanded ? "⤡ collapse" : "⤢"}
                </button>
              </header>
              <div className={styles.stageContent}>{content}</div>
            </div>,
            document.body,
            element.instanceId,
          )
        : null}
    </>
  );
}

export function BoardElementView({
  element,
  highlight,
  expanded,
  visible,
  onCollapse,
  onExpand,
  onBenchEvent,
  onBenchReady,
  onBenchSemanticEvent,
  onChallengePrediction,
  onChallengeVerdict,
}: ElementProps & {
  expanded: boolean;
  visible: boolean;
  onCollapse: () => void;
  onExpand: () => void;
}) {
  const elementHighlighted = isElementHighlighted(highlight, element);
  switch (element.type) {
    case "note":
      return <NoteCard element={element} highlight={highlight} />;
    case "takeaway":
      return <TakeawayCard element={element} highlight={highlight} />;
    case "formula":
      return <FormulaCard element={element} highlight={highlight} />;
    case "challenge":
      return (
        <ChallengeCard
          element={element}
          highlight={highlight}
          onChallengePrediction={onChallengePrediction}
          onChallengeVerdict={onChallengeVerdict}
        />
      );
    case "figure":
    case "bench":
      return (
        <ExpandablePortal
          element={element}
          expanded={expanded}
          highlighted={elementHighlighted}
          highlightedPart={elementHighlighted ? highlight?.part : undefined}
          visible={visible}
          onCollapse={onCollapse}
          onExpand={onExpand}
          onBenchEvent={onBenchEvent}
          onBenchReady={onBenchReady}
          onBenchSemanticEvent={onBenchSemanticEvent}
        />
      );
  }
}

function MeasurementEntry({
  entry,
  elementRef,
}: {
  entry: BoardCatalogEntry;
  elementRef: (node: HTMLDivElement | null) => void;
}) {
  if (entry.type === "figure" || entry.type === "bench") return null;
  return (
    <div className={styles.measurementItem} ref={elementRef}>
      <Card kind={entry.type} highlighted={false} measurement>
        {entry.type === "note" || entry.type === "takeaway" ? (
          <>
            <span className={styles.eyebrow}>
              {entry.type === "note"
                ? `Key point · ${entry.elementId}`
                : `Takeaway · ${entry.elementId}`}
            </span>
            <p>{entry.text}</p>
          </>
        ) : entry.type === "formula" ? (
          <FormulaBody
            label={`Formula · ${entry.elementId}`}
            latex={entry.latex}
            note={entry.note}
          />
        ) : (
          <ChallengeBody
            challengeId={entry.elementId}
            prediction={entry.prediction}
            task={entry.task}
            verdict={entry.verdict}
          />
        )}
      </Card>
    </div>
  );
}

export function TextHeightMeasurer({
  entries,
  onMeasure,
}: {
  entries: ReadonlyMap<string, BoardCatalogEntry>;
  onMeasure: (elementId: string, height: number) => void;
}) {
  const measured = useRef(new Set<string>());
  return (
    <div aria-hidden className={styles.measurementLayer}>
      {[...entries].map(([id, entry]) => (
        <MeasurementEntry
          entry={entry}
          elementRef={(node) => {
            if (!node || measured.current.has(id)) return;
            // Board layout is in virtual board units, so read offsetHeight:
            // getBoundingClientRect() would return the classroom's CSS scale
            // applied to it, under-allocating every card below 1440x900.
            // The frozen height is final, so wait for the real fonts first —
            // fallback metrics wrap differently and would be baked in. Defer
            // with a timer rather than a frame: a backgrounded tab never
            // paints, and a card that misses its measurement falls back to a
            // height too small for its own content.
            const freeze = () =>
              setTimeout(() => {
                if (measured.current.has(id)) return;
                const height = node.offsetHeight;
                if (height > 0) {
                  measured.current.add(id);
                  onMeasure(id, height);
                }
              }, 0);
            if (document.fonts?.status === "loaded") freeze();
            else document.fonts.ready.then(freeze).catch(freeze);
          }}
          key={id}
        />
      ))}
    </div>
  );
}
