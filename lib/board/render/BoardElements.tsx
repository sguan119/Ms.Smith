"use client";

import katex from "katex";
import {
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import { benchRegistry } from "@/lib/benches/registry";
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
      {children}
    </article>
  );
}

export function NoteCard({
  element,
  highlight,
}: ElementProps & { element: Extract<BoardElement, { type: "note" }> }) {
  return (
    <Card kind="note" highlighted={highlight?.elementId === element.elementId}>
      <span className={styles.eyebrow}>Key idea</span>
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
      highlighted={highlight?.elementId === element.elementId}
    >
      <span className={styles.eyebrow}>Takeaway</span>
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
      highlighted={highlight?.elementId === element.elementId}
    >
      <FormulaBody
        latex={element.latex}
        label={element.label}
        note={element.note}
      />
    </Card>
  );
}

function ChallengeBody({
  prediction,
  task,
  verdict,
}: Pick<
  Extract<BoardElement, { type: "challenge" }>,
  "prediction" | "task" | "verdict"
>) {
  const [selection, setSelection] = useState<number | null>(null);
  const [result, setResult] = useState<"pass" | "fail" | null>(null);
  return (
    <>
      <section className={styles.challengePrediction}>
        <span className={styles.eyebrow}>1 · Predict</span>
        <p>{prediction.stem}</p>
        <div className={styles.options}>
          {prediction.options.map((option, index) => (
            <button
              className={selection === index ? styles.selectedOption : ""}
              key={option.text}
              onClick={() => setSelection(index)}
              type="button"
            >
              {option.text}
            </button>
          ))}
        </div>
      </section>
      <section className={styles.challengeTask}>
        <span className={styles.eyebrow}>2 · Experiment</span>
        <p>{task}</p>
      </section>
      <section className={styles.challengeVerdict} aria-live="polite">
        <div>
          <span className={styles.eyebrow}>3 · Verdict</span>
          <p>
            {result
              ? `${result === "pass" ? "Pass" : "Not yet"} — ${verdict.description}`
              : verdict.description}
          </p>
        </div>
        <button
          disabled={selection === null}
          onClick={() =>
            setResult(
              selection !== null &&
                prediction.options[selection]?.misconceptionId === null
                ? "pass"
                : "fail",
            )
          }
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
}: ElementProps & { element: Extract<BoardElement, { type: "challenge" }> }) {
  return (
    <Card
      kind="challenge"
      highlighted={highlight?.elementId === element.elementId}
    >
      <ChallengeBody
        prediction={element.prediction}
        task={element.task}
        verdict={element.verdict}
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
  component,
  initialState,
  highlightedPart,
}: {
  component: string;
  initialState: unknown;
  highlightedPart?: string;
}) {
  const registration = benchRegistry[component];
  if (!registration) return <p>Unknown bench component: {component}</p>;
  const BenchComponent = registration.component;
  return (
    <BenchComponent
      highlightedPart={highlightedPart}
      initialState={quadraticDeclaredStateSchema.parse(initialState)}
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
}: {
  element: Extract<BoardElement, { type: "figure" | "bench" }>;
  expanded: boolean;
  highlighted: boolean;
  highlightedPart?: string;
  visible: boolean;
  onCollapse: () => void;
  onExpand: () => void;
}) {
  const slotRef = useRef<HTMLDivElement>(null);
  const [slotRect, setSlotRect] = useState<DOMRect | null>(null);

  useLayoutEffect(() => {
    const update = () => {
      if (slotRef.current) setSlotRect(slotRef.current.getBoundingClientRect());
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    const observer = new ResizeObserver(update);
    if (slotRef.current) observer.observe(slotRef.current);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, []);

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
        component={element.component}
        highlightedPart={highlightedPart}
        initialState={element.declaredState}
      />
    );

  return (
    <>
      <div className={styles.portalSlot} ref={slotRef} />
      {typeof document !== "undefined"
        ? createPortal(
            <div
              aria-hidden={!visible}
              className={`${styles.portalElement} ${
                expanded ? styles.portalExpanded : ""
              } ${highlighted ? styles.highlighted : ""}`}
              style={portalStyle}
            >
              <button
                className={styles.expandButton}
                onClick={expanded ? onCollapse : onExpand}
                type="button"
              >
                {expanded ? "Collapse" : "Expand"}
              </button>
              {content}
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
}: ElementProps & {
  expanded: boolean;
  visible: boolean;
  onCollapse: () => void;
  onExpand: () => void;
}) {
  switch (element.type) {
    case "note":
      return <NoteCard element={element} highlight={highlight} />;
    case "takeaway":
      return <TakeawayCard element={element} highlight={highlight} />;
    case "formula":
      return <FormulaCard element={element} highlight={highlight} />;
    case "challenge":
      return <ChallengeCard element={element} highlight={highlight} />;
    case "figure":
    case "bench":
      return (
        <ExpandablePortal
          element={element}
          expanded={expanded}
          highlighted={highlight?.elementId === element.elementId}
          highlightedPart={
            highlight?.elementId === element.elementId
              ? highlight.part
              : undefined
          }
          visible={visible}
          onCollapse={onCollapse}
          onExpand={onExpand}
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
              {entry.type === "note" ? "Key idea" : "Takeaway"}
            </span>
            <p>{entry.text}</p>
          </>
        ) : entry.type === "formula" ? (
          <FormulaBody
            label={entry.label}
            latex={entry.latex}
            note={entry.note}
          />
        ) : (
          <ChallengeBody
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
            requestAnimationFrame(() => {
              const height = Math.ceil(node.getBoundingClientRect().height);
              if (height > 0) {
                measured.current.add(id);
                onMeasure(id, height);
              }
            });
          }}
          key={id}
        />
      ))}
    </div>
  );
}
