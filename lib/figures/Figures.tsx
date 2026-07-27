"use client";

import {
  conditionNumber,
  fromEigenbasis,
  optimizerStep,
  type Vec2,
} from "@/lib/sim/quadratic";

import type { FigureComponentProps } from "./contract";
import styles from "./figures.module.css";

function partClass(id: string, highlightedPart?: string) {
  return highlightedPart === id ? styles.highlightedPart : "";
}

function Contours({
  round = false,
  rotation = -20,
}: {
  round?: boolean;
  rotation?: number;
}) {
  return (
    <div
      className={`${styles.contours} ${round ? styles.roundContours : ""}`}
      style={{ transform: `translate(-50%, -50%) rotate(${rotation}deg)` }}
    >
      <i />
      <i />
      <i />
    </div>
  );
}

export function EigenDirectionFigure({
  highlightedPart,
}: FigureComponentProps<undefined>) {
  return (
    <div className={styles.figure} aria-label="Eigen direction decomposition">
      <div className={styles.eigenScene}>
        <Contours />
        <div
          className={`${styles.axis} ${styles.fastAxis} ${partClass("eigen-fast", highlightedPart)}`}
          data-part="eigen-fast"
        />
        <div
          className={`${styles.axis} ${styles.slowAxis} ${partClass("eigen-slow", highlightedPart)}`}
          data-part="eigen-slow"
        />
        <b className={styles.point}>θ</b>
        <div
          className={`${styles.vector} ${styles.fastComponent} ${partClass("grad-fast-component", highlightedPart)}`}
          data-part="grad-fast-component"
        >
          fast component
        </div>
        <div
          className={`${styles.vector} ${styles.slowComponent} ${partClass("grad-slow-component", highlightedPart)}`}
          data-part="grad-slow-component"
        >
          slow component
        </div>
      </div>
      <div className={styles.figureCopy}>
        <strong>One gradient, two natural directions</strong>
        <span>The steep component dominates even when the center lies elsewhere.</span>
      </div>
    </div>
  );
}

const regimes = [
  { id: "divergent", label: "diverge", range: "r < −1" },
  { id: "critical", label: "knife edge", range: "r = −1" },
  { id: "oscillatory", label: "alternate + shrink", range: "−1 < r < 0" },
  { id: "monotone", label: "same side + shrink", range: "0 < r < 1" },
  { id: "divergent", label: "diverge", range: "r > 1" },
] as const;

export function MultiplierRegimeFigure({
  highlightedPart,
}: FigureComponentProps<undefined>) {
  return (
    <div className={`${styles.figure} ${styles.regimeFigure}`}>
      <div className={styles.regimes} aria-label="Multiplier regimes">
        {regimes.map((regime, index) => (
          <div
            className={`${styles.regime} ${styles[regime.id]} ${partClass(regime.id, highlightedPart)}`}
            data-part={regime.id}
            key={`${regime.id}-${index}`}
          >
            <b>{regime.range}</b>
            <span>{regime.label}</span>
          </div>
        ))}
        <div className={styles.numberLine} />
      </div>
      <div className={styles.figureCopy}>
        <strong>r = 1 − ηλ</strong>
        <span>The sign says which side; |r| says shrink or grow.</span>
      </div>
    </div>
  );
}

function simulateKappa(kappa: number, stepBudget: number): Vec2[] {
  let point: Vec2 = [4, 3];
  let velocity: Vec2 = [0, 0];
  const path = [point];
  const parameters = {
    optimizer: "gd" as const,
    eta: 1.6 / kappa,
    beta: 0,
    lambda: [kappa, 1] as Vec2,
    rotation: 24,
  };
  for (let step = 0; step < stepBudget; step += 1) {
    const next = optimizerStep(point, velocity, parameters);
    point = next.point;
    velocity = next.velocity;
    path.push(point);
  }
  return path;
}

function MiniTrajectory({
  kappa,
  stepBudget,
  highlightedPart,
}: {
  kappa: number;
  stepBudget: number;
  highlightedPart?: string;
}) {
  const path = simulateKappa(kappa, stepBudget);
  const final = path.at(-1) ?? [0, 0];
  const id = `kappa-${kappa}`;
  return (
    <div
      className={`${styles.kappaPanel} ${partClass(id, highlightedPart)}`}
      data-part={id}
    >
      <b>κ = {conditionNumber([kappa, 1]).toFixed(0)}</b>
      <div className={styles.miniField}>
        <Contours round={kappa === 1} rotation={-24} />
        {path.filter((_, index) => index % Math.max(1, Math.floor(stepBudget / 8)) === 0).map((point, index) => (
          <i
            key={index}
            style={{
              left: `${50 + point[0] * 8}%`,
              top: `${50 - point[1] * 8}%`,
            }}
          />
        ))}
        <em
          style={{
            left: `${50 + final[0] * 8}%`,
            top: `${50 - final[1] * 8}%`,
          }}
        />
      </div>
      <span>{Math.hypot(...final).toFixed(2)} from center</span>
    </div>
  );
}

export type ConditionNumberProps = {
  kappas: number[];
  stepBudget: number;
};

export function ConditionNumberFigure({
  props,
  highlightedPart,
}: FigureComponentProps<ConditionNumberProps>) {
  return (
    <div className={`${styles.figure} ${styles.conditionFigure}`}>
      <div className={styles.kappaGrid}>
        {props.kappas.map((kappa) => (
          <MiniTrajectory
            highlightedPart={highlightedPart}
            kappa={kappa}
            key={kappa}
            stepBudget={props.stepBudget}
          />
        ))}
      </div>
      <div className={styles.figureCopy}>
        <strong>Same {props.stepBudget}-step budget</strong>
        <span>Safe in every panel; efficient only when the scales agree.</span>
      </div>
    </div>
  );
}

export function PreconditioningGeometryFigure({
  highlightedPart,
}: FigureComponentProps<undefined>) {
  return (
    <div className={`${styles.figure} ${styles.preconditionFigure}`}>
      <div
        className={`${styles.geometryPanel} ${partClass("original-geometry", highlightedPart)}`}
        data-part="original-geometry"
      >
        <b>Original coordinates</b>
        <div className={styles.geometryField}>
          <Contours />
          <div className={styles.zigzagPath}>↘ ↙ ↘ ↙</div>
        </div>
      </div>
      <div
        className={`${styles.transformArrow} ${partClass("transform", highlightedPart)}`}
        data-part="transform"
      >
        P<sup>1/2</sup> →
      </div>
      <div
        className={`${styles.geometryPanel} ${partClass("whitened-geometry", highlightedPart)}`}
        data-part="whitened-geometry"
      >
        <b>Effective coordinates</b>
        <div className={styles.geometryField}>
          <Contours round rotation={0} />
          <div
            className={`${styles.directPath} ${partClass("update-directions", highlightedPart)}`}
            data-part="update-directions"
          >
            ↘
          </div>
        </div>
      </div>
    </div>
  );
}
