"use client";

import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import lessonPackJson from "@/content/lessons/ml-optimization.lesson-pack.json";
import type {
  Bench,
  BenchComponentProps,
  BenchEvent,
} from "@/lib/benches/contract";
import {
  add,
  conditionNumber,
  criticalEta,
  gradient,
  isOptimizerStable,
  loss,
  norm,
  optimizerMultipliers,
  optimizerRegime,
  optimizerStep,
  QUADRATIC_CONSTANTS,
  scale,
  subtract,
  toEigenbasis,
  type Vec2,
} from "@/lib/sim/quadratic";
import { summarizeOptimizerEvents } from "@/lib/summarizer/optimizer";

import { quadraticPredicates } from "./predicates";
import {
  initializeQuadraticState,
  quadraticDeclaredStateSchema,
  quadraticPatchSchema,
  type QuadraticDeclaredState,
  type QuadraticPatch,
  type QuadraticState,
} from "./schema";
import styles from "./quadratic-optimizer.module.css";

const presets = lessonPackJson.benches[0].presets.map((preset) => ({
  ...preset,
  patch: quadraticPatchSchema.parse(preset.patch),
}));

type RuntimeState = ReturnType<typeof initializeQuadraticState>;

function createRuntime(input: QuadraticDeclaredState): RuntimeState {
  const state = initializeQuadraticState(input);
  const firstLoss = loss(state.start, state);
  return {
    ...state,
    initialLoss: firstLoss,
    lossHistory: [firstLoss],
    eigenHistory: [toEigenbasis(state.start, state)],
  };
}

function advance(state: RuntimeState): RuntimeState {
  if (state.step >= QUADRATIC_CONSTANTS.maxSimulationSteps) {
    return { ...state, running: false };
  }
  const result = optimizerStep(state.ball, state.velocity, state);
  const nextLoss = loss(result.point, state);
  const nextDistance = norm(result.point);
  const previousDistance = norm(state.ball);
  const escaped = !Number.isFinite(nextLoss) || nextDistance > 100;
  const converged =
    state.initialLoss > 0 && nextLoss < state.initialLoss * 0.01;
  return {
    ...state,
    ball: result.point,
    velocity: result.velocity,
    trajectory: [...state.trajectory, result.point],
    lossHistory: [...state.lossHistory, Number.isFinite(nextLoss) ? nextLoss : 1e12],
    eigenHistory: [...state.eigenHistory, toEigenbasis(result.point, state)],
    updateDirections: [...state.updateDirections, result.update],
    step: state.step + 1,
    pathLength: state.pathLength + norm(result.update),
    maxOvershoot: Math.max(
      state.maxOvershoot,
      Math.max(0, nextDistance - previousDistance),
    ),
    everDiverged:
      state.everDiverged ||
      escaped ||
      (nextDistance > previousDistance * 1.02 &&
        optimizerRegime(state) === "diverging"),
    running: escaped || converged ? false : state.running,
  };
}

function canvasPoint(
  event: ReactPointerEvent<HTMLCanvasElement>,
  canvas: HTMLCanvasElement,
): Vec2 {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  return [
    (x * 2 - 1) * QUADRATIC_CONSTANTS.plotExtent,
    (1 - y * 2) * QUADRATIC_CONSTANTS.plotExtent,
  ];
}

type ArrowOptions = {
  color: string;
  dash?: number[];
  head: number;
  truncated?: boolean;
  width: number;
};

function drawArrow(
  context: CanvasRenderingContext2D,
  from: Vec2,
  to: Vec2,
  project: (point: Vec2) => Vec2,
  options: ArrowOptions,
) {
  const start = project(from);
  const end = project(to);
  if (Math.hypot(end[0] - start[0], end[1] - start[1]) < 2) return;
  const { head } = options;
  const angle = Math.atan2(end[1] - start[1], end[0] - start[0]);
  context.save();
  context.strokeStyle = options.color;
  context.fillStyle = options.color;
  context.lineCap = "round";
  context.lineWidth = options.width;
  if (options.dash) context.setLineDash(options.dash);
  context.beginPath();
  context.moveTo(...start);
  context.lineTo(
    end[0] - Math.cos(angle) * head * 0.7,
    end[1] - Math.sin(angle) * head * 0.7,
  );
  context.stroke();
  context.setLineDash([]);
  const chevron = (tip: Vec2, alpha: number) => {
    context.globalAlpha = alpha;
    context.beginPath();
    context.moveTo(...tip);
    context.lineTo(
      tip[0] - head * Math.cos(angle - Math.PI / 7),
      tip[1] - head * Math.sin(angle - Math.PI / 7),
    );
    context.lineTo(
      tip[0] - head * 0.62 * Math.cos(angle),
      tip[1] - head * 0.62 * Math.sin(angle),
    );
    context.lineTo(
      tip[0] - head * Math.cos(angle + Math.PI / 7),
      tip[1] - head * Math.sin(angle + Math.PI / 7),
    );
    context.closePath();
    context.fill();
    context.globalAlpha = 1;
  };
  chevron(end, 1);
  if (options.truncated) {
    // A second, fainter head reads as "the real step runs further than this".
    chevron(
      [
        end[0] - Math.cos(angle) * head * 0.85,
        end[1] - Math.sin(angle) * head * 0.85,
      ],
      0.45,
    );
  }
  context.restore();
}

function renderCanvas(
  canvas: HTMLCanvasElement,
  state: RuntimeState,
  highlightedPart?: string,
) {
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (
    canvas.width !== Math.round(width * ratio) ||
    canvas.height !== Math.round(height * ratio)
  ) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const context = canvas.getContext("2d");
  if (!context || width === 0 || height === 0) return;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  context.fillStyle = "#faf8f4";
  context.fillRect(0, 0, width, height);

  const roomy = height >= 260;
  const shortest = Math.min(width, height);
  const unit = (shortest * 0.84) / (2 * QUADRATIC_CONSTANTS.plotExtent);
  const centre: Vec2 = [width / 2, height / 2];
  const project = (point: Vec2): Vec2 => [
    centre[0] + point[0] * unit,
    centre[1] - point[1] * unit,
  ];
  const angle = (state.rotation * Math.PI) / 180;
  const basis: Vec2 = [Math.cos(angle), Math.sin(angle)];
  const orthogonal: Vec2 = [-basis[1], basis[0]];

  context.strokeStyle = "rgba(27, 25, 23, .07)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(0, Math.round(centre[1]) + 0.5);
  context.lineTo(width, Math.round(centre[1]) + 0.5);
  context.moveTo(Math.round(centre[0]) + 0.5, 0);
  context.lineTo(Math.round(centre[0]) + 0.5, height);
  context.stroke();

  // Iso-loss ellipses. A semi-axis is sqrt(2L / lambda), so the long axis
  // always follows the flattest eigendirection. The family is scaled to the
  // panel, so the picture stays readable at any aspect ratio or rotation.
  const shapeAlongBasis = 1 / Math.sqrt(state.lambda[0]);
  const shapeAlongOrthogonal = 1 / Math.sqrt(state.lambda[1]);
  const spanX = Math.hypot(
    shapeAlongBasis * basis[0],
    shapeAlongOrthogonal * orthogonal[0],
  );
  const spanY = Math.hypot(
    shapeAlongBasis * basis[1],
    shapeAlongOrthogonal * orthogonal[1],
  );
  const outer =
    1.9 * Math.min(width / 2 / unit / spanX, height / 2 / unit / spanY);
  const levels = roomy ? 9 : 6;
  context.lineWidth = 1;
  // Outer ring first, so the translucent fills stack up into a basin.
  for (let level = levels; level >= 1; level -= 1) {
    const fraction = level / levels;
    context.fillStyle = "rgba(47, 93, 138, .022)";
    context.strokeStyle = `rgba(47, 93, 138, ${(
      0.2 +
      (levels - level) * 0.026
    ).toFixed(3)})`;
    context.save();
    context.translate(centre[0], centre[1]);
    context.rotate(-angle);
    context.beginPath();
    context.ellipse(
      0,
      0,
      shapeAlongBasis * outer * fraction * unit,
      shapeAlongOrthogonal * outer * fraction * unit,
      0,
      0,
      Math.PI * 2,
    );
    context.fill();
    context.stroke();
    context.restore();
  }

  if (state.showEigenbasis) {
    const reach = Math.hypot(width, height) / unit;
    context.save();
    context.setLineDash([5, 4]);
    context.lineWidth = 1;
    context.strokeStyle = "rgba(47, 93, 138, .52)";
    for (const direction of [basis, orthogonal]) {
      const far = scale(direction, reach);
      context.beginPath();
      context.moveTo(...project(scale(far, -1)));
      context.lineTo(...project(far));
      context.stroke();
    }
    context.restore();
    if (roomy) {
      context.save();
      context.font = '11px "IBM Plex Mono", "Cascadia Mono", monospace';
      context.textAlign = "center";
      context.textBaseline = "middle";
      const labelRadius = shortest * 0.46;
      const labels = [
        { direction: basis, text: `v₁ (λ=${state.lambda[0].toFixed(1)})` },
        { direction: orthogonal, text: `v₂ (λ=${state.lambda[1].toFixed(1)})` },
      ];
      for (const { direction, text } of labels) {
        const anchor: Vec2 = [
          centre[0] + direction[0] * labelRadius - direction[1] * 13,
          centre[1] - direction[1] * labelRadius - direction[0] * 13,
        ];
        const half = context.measureText(text).width / 2 + 4;
        context.fillStyle = "#faf8f4";
        context.fillRect(anchor[0] - half, anchor[1] - 8, half * 2, 16);
        context.fillStyle = "rgba(47, 93, 138, .62)";
        context.fillText(text, anchor[0], anchor[1]);
      }
      context.restore();
    }
  }

  if (state.trajectory.length > 1) {
    context.save();
    context.strokeStyle = "#2f5d8a";
    context.lineWidth = roomy ? 2.2 : 1.6;
    context.lineJoin = "round";
    context.lineCap = "round";
    context.beginPath();
    state.trajectory.forEach((point, index) => {
      if (index === 0) context.moveTo(...project(point));
      else context.lineTo(...project(point));
    });
    context.stroke();
    context.restore();
  }

  const dotRadius = roomy ? 3.2 : 2.1;
  const every = Math.max(1, Math.ceil(state.trajectory.length / 26));
  const lastIndex = state.trajectory.length - 1;
  context.fillStyle = "#2f5d8a";
  state.trajectory.forEach((point, index) => {
    if (index % every !== 0 && index !== lastIndex) return;
    const projected = project(point);
    context.globalAlpha = 0.45 + 0.55 * (index / Math.max(1, lastIndex));
    context.beginPath();
    context.arc(projected[0], projected[1], dotRadius, 0, Math.PI * 2);
    context.fill();
  });
  context.globalAlpha = 1;

  const origin = project([0, 0]);
  context.fillStyle = "#1b1917";
  context.beginPath();
  context.arc(origin[0], origin[1], roomy ? 3.4 : 2.4, 0, Math.PI * 2);
  context.fill();

  const ball = project(state.ball);
  const margin = roomy ? 16 : 10;
  const offPlot =
    ball[0] < margin ||
    ball[0] > width - margin ||
    ball[1] < margin ||
    ball[1] > height - margin;
  const ballRadius = roomy ? 6.5 : 4.6;

  if (!offPlot) {
    const currentGradient = gradient(state.ball, state);
    const gradientLength = norm(currentGradient);
    if (gradientLength > 1e-6) {
      const visible = Math.max(0.55, Math.min(2.2, gradientLength * 0.32));
      drawArrow(
        context,
        state.ball,
        subtract(state.ball, scale(currentGradient, visible / gradientLength)),
        project,
        {
          color: "rgba(55, 107, 140, .58)",
          dash: [3, 3],
          head: roomy ? 7 : 5,
          width: roomy ? 1.6 : 1.2,
        },
      );
    }
    const next = optimizerStep(state.ball, state.velocity, state);
    const stepVector = subtract(next.point, state.ball);
    const stepLength = norm(stepVector);
    const reachLimit = QUADRATIC_CONSTANTS.plotExtent * 0.6;
    const truncated = stepLength > reachLimit;
    drawArrow(
      context,
      state.ball,
      truncated
        ? add(state.ball, scale(stepVector, reachLimit / stepLength))
        : next.point,
      project,
      {
        color: "#c25a1f",
        head: roomy ? 9 : 6,
        truncated,
        width: roomy ? 2.4 : 1.8,
      },
    );
  }

  const marker: Vec2 = offPlot
    ? [
        Math.min(Math.max(ball[0], margin), width - margin),
        Math.min(Math.max(ball[1], margin), height - margin),
      ]
    : ball;

  if (highlightedPart === "ball") {
    context.strokeStyle = "#ffd85c";
    context.lineWidth = 4;
    context.beginPath();
    context.arc(marker[0], marker[1], ballRadius + 6, 0, Math.PI * 2);
    context.stroke();
  }

  context.fillStyle = "rgba(194, 90, 31, .14)";
  context.beginPath();
  context.arc(marker[0], marker[1], ballRadius * 2.1, 0, Math.PI * 2);
  context.fill();

  if (offPlot) {
    // The run has left the frame; mark the edge it exited instead of pinning a
    // solid dot to a position that is not on the plot.
    const outward = Math.atan2(marker[1] - centre[1], marker[0] - centre[0]);
    context.save();
    context.strokeStyle = "#c25a1f";
    context.fillStyle = "#c25a1f";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(marker[0], marker[1], ballRadius, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    for (const turn of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
      const point: Vec2 = [
        marker[0] + Math.cos(outward + turn) * ballRadius * 0.62,
        marker[1] + Math.sin(outward + turn) * ballRadius * 0.62,
      ];
      if (turn === 0) context.moveTo(...point);
      else context.lineTo(...point);
    }
    context.closePath();
    context.fill();
    if (roomy) {
      context.font = '11px "IBM Plex Mono", "Cascadia Mono", monospace';
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(
        "off plot",
        marker[0] - Math.cos(outward) * 34,
        marker[1] - Math.sin(outward) * 22,
      );
    }
    context.restore();
    return;
  }

  context.strokeStyle = "#ffffff";
  context.lineWidth = 2;
  context.fillStyle = "#c25a1f";
  context.beginPath();
  context.arc(marker[0], marker[1], ballRadius, 0, Math.PI * 2);
  context.fill();
  context.stroke();
}

function rangeProgress(value: number, min: number, max: number) {
  return `${Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))}%`;
}

function renderSparkline(canvas: HTMLCanvasElement, values: number[]) {
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width === 0 || height === 0) return;
  if (
    canvas.width !== Math.round(width * ratio) ||
    canvas.height !== Math.round(height * ratio)
  ) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const context = canvas.getContext("2d");
  if (!context) return;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);

  const finite = values.map((value) =>
    Number.isFinite(value) ? Math.log10(Math.max(value, 1e-8)) : 12,
  );
  const minimum = Math.min(...finite);
  const span = Math.max(Math.max(...finite) - minimum, 0.0001);
  const left = 9;
  const right = width - 9;
  const top = 24;
  const bottom = height - 11;
  const points: Vec2[] =
    finite.length === 1
      ? [
          [left, (top + bottom) / 2],
          [right, (top + bottom) / 2],
        ]
      : finite.map((value, index) => [
          left + (index / (finite.length - 1)) * (right - left),
          bottom - ((value - minimum) / span) * (bottom - top),
        ]);

  context.save();
  context.setLineDash([3, 3]);
  context.strokeStyle = "rgba(27, 25, 23, .1)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(left, Math.round(bottom) + 0.5);
  context.lineTo(right, Math.round(bottom) + 0.5);
  context.stroke();
  context.restore();

  context.fillStyle = "rgba(194, 90, 31, .09)";
  context.beginPath();
  context.moveTo(points[0][0], bottom);
  for (const point of points) context.lineTo(...point);
  context.lineTo(points[points.length - 1][0], bottom);
  context.closePath();
  context.fill();

  context.strokeStyle = "#c25a1f";
  context.lineWidth = 1.6;
  context.lineJoin = "round";
  context.lineCap = "round";
  context.beginPath();
  points.forEach((point, index) => {
    if (index === 0) context.moveTo(...point);
    else context.lineTo(...point);
  });
  context.stroke();
}

export function QuadraticOptimizerBench({
  initialState,
  presetId,
  highlightedPart,
  onEvent,
  onSemanticEvent,
  onReady,
}: BenchComponentProps) {
  const declared = useMemo(
    () => quadraticDeclaredStateSchema.parse(initialState),
    [initialState],
  );
  const [state, setState] = useState(() => createRuntime(declared));
  const [activePresetId, setActivePresetId] = useState(presetId ?? "");
  const stateRef = useRef(state);
  const listeners = useRef(new Set<(event: BenchEvent) => void>());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sparklineRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<number | null>(null);
  const lastStepAt = useRef(0);
  const eventBuffer = useRef<BenchEvent[]>([]);
  const summaryTimer = useRef<number | null>(null);

  stateRef.current = state;

  useEffect(() => {
    setActivePresetId(presetId ?? "");
  }, [presetId]);

  const emit = useCallback(
    (event: BenchEvent) => {
      listeners.current.forEach((listener) => listener(event));
      onEvent?.(event);
      if (event.type !== "state") {
        eventBuffer.current.push(event);
        if (summaryTimer.current !== null) {
          window.clearTimeout(summaryTimer.current);
        }
        summaryTimer.current = window.setTimeout(() => {
          for (const summary of summarizeOptimizerEvents(eventBuffer.current)) {
            console.info("[optimizer summary]", summary.message);
            onSemanticEvent?.({
              type: summary.type,
              message: summary.message,
              data: summary,
            });
          }
          eventBuffer.current = [];
        }, 520);
      }
    },
    [onEvent, onSemanticEvent],
  );

  const resetWithPatch = useCallback(
    (patch: QuadraticPatch, event?: BenchEvent) => {
      setState((current) => {
        const nextDeclared = quadraticDeclaredStateSchema.parse({
          optimizer: current.optimizer,
          eta: current.eta,
          beta: current.beta,
          lambda: current.lambda,
          rotation: current.rotation,
          start: current.start,
          showEigenbasis: current.showEigenbasis,
          running: false,
          precondBasis: current.precondBasis,
          precondDiag: current.precondDiag,
          ...patch,
        });
        return createRuntime(nextDeclared);
      });
      if (event) emit(event);
    },
    [emit],
  );

  useEffect(() => {
    const bench: Bench<QuadraticState> = {
      getState: () => stateRef.current,
      setState: (patch) =>
        resetWithPatch(quadraticPatchSchema.parse(patch)),
      subscribe: (listener) => {
        listeners.current.add(listener);
        return () => listeners.current.delete(listener);
      },
      predicates: quadraticPredicates,
    };
    onReady?.(bench);
  }, [onReady, resetWithPatch]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) renderCanvas(canvas, state, highlightedPart);
    const sparkline = sparklineRef.current;
    if (sparkline) renderSparkline(sparkline, state.lossHistory);
  }, [state, highlightedPart]);

  // Collapsing, expanding and window resizes change the panel size without
  // changing bench state, so repaint from the size instead.
  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const repaint = () => {
      const canvas = canvasRef.current;
      if (canvas) renderCanvas(canvas, stateRef.current, highlightedPart);
      const sparkline = sparklineRef.current;
      if (sparkline) renderSparkline(sparkline, stateRef.current.lossHistory);
    };
    const observer = new ResizeObserver(repaint);
    if (canvasRef.current) observer.observe(canvasRef.current);
    if (sparklineRef.current) observer.observe(sparklineRef.current);
    return () => observer.disconnect();
  }, [highlightedPart]);

  useEffect(() => {
    onEvent?.({
      type: "state",
      state,
      timestamp: performance.now(),
    });
  }, [onEvent, state]);

  useEffect(() => {
    if (!state.running) {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      return;
    }
    const tick = (time: number) => {
      if (time - lastStepAt.current >= QUADRATIC_CONSTANTS.simulationStepMs) {
        lastStepAt.current = time;
        setState((current) => advance(current));
      }
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, [state.running]);

  useEffect(
    () => () => {
      if (summaryTimer.current !== null) {
        window.clearTimeout(summaryTimer.current);
      }
    },
    [],
  );

  const currentLoss = state.lossHistory.at(-1) ?? state.initialLoss;
  const currentMultipliers = optimizerMultipliers(state);
  const currentRegime = optimizerRegime(state);
  const applyControl = (patch: QuadraticPatch) => {
    setActivePresetId("");
    resetWithPatch(patch);
  };
  const etaLog = Math.log10(state.eta);
  const etaMinLog = Math.log10(QUADRATIC_CONSTANTS.etaMin);
  const etaMaxLog = Math.log10(QUADRATIC_CONSTANTS.etaMax);
  const etaThresholdLog = Math.log10(criticalEta(state.lambda));
  const etaDanger = currentRegime === "diverging";
  const multiplierNote = (value: number) => {
    const magnitude = Math.abs(value);
    if (magnitude > 1 + Number.EPSILON * 16) return "diverging";
    if (magnitude >= 1 - Number.EPSILON * 16) return "knife edge";
    return null;
  };
  const rangeStyle = (progress: string, color: string) =>
    ({
      "--range-progress": progress,
      "--range-color": color,
    }) as CSSProperties;
  const toggleRun = () => {
    setState((current) => ({ ...current, running: !current.running }));
    emit({ type: "run", timestamp: performance.now() });
  };
  const takeStep = () => {
    setState((current) => advance({ ...current, running: false }));
    emit({ type: "step", timestamp: performance.now() });
  };
  const resetRun = () =>
    resetWithPatch(
      {},
      { type: "reset", timestamp: performance.now() },
    );
  const renderActions = (className: string) => (
    <div className={`${styles.actions} ${className}`} data-part="bench-actions">
      <button
        className={styles.runButton}
        onClick={toggleRun}
        type="button"
      >
        {state.running ? "Ⅱ pause" : "▶ run"}
      </button>
      <button
        className={styles.secondaryButton}
        onClick={takeStep}
        type="button"
      >
        step
      </button>
      <button
        className={styles.secondaryButton}
        onClick={resetRun}
        type="button"
      >
        reset
      </button>
    </div>
  );

  return (
    <div className={styles.bench} data-part="bench-root">
      <header className={styles.header} data-part="bench-header">
        <div>
          <span>Bench · quadratic-optimizer</span>
        </div>
        <select
          aria-label="Preset"
          data-part="preset-control"
          onChange={(event) => {
            const preset = presets.find(({ id }) => id === event.target.value);
            if (preset) {
              setActivePresetId(preset.id);
              resetWithPatch(preset.patch, {
                type: "preset",
                presetId: preset.id,
                timestamp: performance.now(),
              });
            }
          }}
          value={activePresetId}
        >
          <option disabled value="">preset · choose</option>
          {presets.map((preset) => (
            <option key={preset.id} value={preset.id}>
              preset · {preset.id}
            </option>
          ))}
        </select>
      </header>

      <div className={styles.main} data-part="bench-main">
        <div className={styles.trajectoryPanel} data-part="trajectory-panel">
          <canvas
            aria-label="Quadratic loss surface; drag to move the start point"
            className={
              highlightedPart === "ball" ? styles.highlightedCanvas : ""
            }
            data-part="loss-surface"
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              const start = canvasPoint(event, event.currentTarget);
              applyControl({ start });
            }}
            onPointerMove={(event) => {
              if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
              applyControl({ start: canvasPoint(event, event.currentTarget) });
            }}
            ref={canvasRef}
          />
          <small>
            <span>
              λ₁={state.lambda[0].toFixed(1)} · λ₂={state.lambda[1].toFixed(1)}{" "}
              · rot {state.rotation}°
            </span>
            <span className={styles.legendExtra}>
              {" "}· dashed = eigendirections · orange arrow = next step ·
              orange dot = current position
            </span>
          </small>
        </div>
        <aside className={styles.readout} data-part="bench-readout">
          <span className={styles.readoutTitle}>Readouts</span>
          <section className={styles.eigenvalueRow} data-part="eigenvalues">
            <span>λ₁ / λ₂</span>
            <b>{state.lambda[0].toFixed(1)} / {state.lambda[1].toFixed(1)}</b>
          </section>
          <section className={styles.readoutRow} data-part="multiplier-r1">
            <span>multiplier r₁</span>
            <b data-danger={currentMultipliers[0] < 0}>
              {currentMultipliers[0].toFixed(3)}
              {multiplierNote(currentMultipliers[0]) ? (
                <em className={styles.multiplierNote}>
                  {multiplierNote(currentMultipliers[0])}
                </em>
              ) : null}
            </b>
          </section>
          <section className={styles.readoutRow} data-part="multiplier-r2">
            <span>multiplier r₂</span>
            <b data-danger={currentMultipliers[1] < 0}>
              {currentMultipliers[1].toFixed(3)}
              {multiplierNote(currentMultipliers[1]) ? (
                <em className={styles.multiplierNote}>
                  {multiplierNote(currentMultipliers[1])}
                </em>
              ) : null}
            </b>
          </section>
          <section className={`${styles.readoutRow} ${styles.overshootRow}`}>
            <span>peak overshoot</span>
            <b>{state.maxOvershoot.toFixed(2)}×</b>
          </section>
          <section className={styles.metrics} data-part="metrics">
            <div className={styles.compactMetric}>
              <span>loss / step</span>
              <b>
                {Number.isFinite(currentLoss) ? currentLoss.toFixed(2) : "∞"} · {state.step}
              </b>
            </div>
            <div className={styles.metricRow}>
              <span>loss</span>
              <b>{Number.isFinite(currentLoss) ? currentLoss.toFixed(2) : "∞"}</b>
            </div>
            <div className={styles.metricRow}>
              <span>step</span>
              <b>{state.step} / {QUADRATIC_CONSTANTS.maxSimulationSteps}</b>
            </div>
            <div
              aria-label="Loss history sparkline"
              className={styles.sparklinePlot}
              data-part="loss-sparkline"
              role="img"
            >
              <span className={styles.sparklineLabel}>loss (log)</span>
              <canvas className={styles.sparklineCanvas} ref={sparklineRef} />
            </div>
          </section>
          <section className={styles.stabilityRow}>
            <span>stable?</span>
            <em data-stable={isOptimizerStable(state)}>
              {currentRegime === "stable"
                ? state.step >= QUADRATIC_CONSTANTS.maxSimulationSteps
                  ? "yes · not converged"
                  : "yes"
                : currentRegime === "knife-edge"
                  ? "knife edge · not convergent"
                  : "no · diverging"}
            </em>
          </section>
          {renderActions(styles.expandedActions)}
        </aside>
      </div>

      <div className={styles.controls} data-part="bench-controls">
        <label className={styles.etaControl} data-part="eta-control">
          <span>η</span>
          <div
            className={styles.rangeShell}
            data-control="eta"
            style={rangeStyle(
              rangeProgress(etaLog, etaMinLog, etaMaxLog),
              "#c25a1f",
            )}
          >
            <input
              aria-label="Learning rate eta"
              max={etaMaxLog}
              min={etaMinLog}
              onChange={(event) => {
                const eta = Number(
                  (10 ** Number(event.target.value)).toFixed(3),
                );
                setActivePresetId("");
                resetWithPatch(
                  { eta },
                  { type: "drag-eta", eta, timestamp: performance.now() },
                );
              }}
              step="0.005"
              type="range"
              value={etaLog}
            />
            <i
              aria-label="2 over lambda max stability threshold"
              className={styles.thresholdTick}
              style={{
                left: rangeProgress(etaThresholdLog, etaMinLog, etaMaxLog),
              }}
            />
          </div>
          <output className={etaDanger ? styles.dangerValue : ""}>
            {state.eta.toFixed(3)}
          </output>
        </label>
        <label className={styles.optimizerControl} data-part="optimizer-control">
          <span>Optimizer</span>
          <select
            aria-label="Optimizer"
            onChange={(event) =>
              applyControl({
                optimizer: event.target.value as QuadraticState["optimizer"],
              })
            }
            value={state.optimizer}
          >
            <option value="gd">GD</option>
            <option value="momentum">Momentum</option>
            <option value="precond">Preconditioned GD</option>
          </select>
        </label>
        <label className={styles.betaControl} data-part="beta-control">
          <span>β</span>
          <div
            className={styles.rangeShell}
            data-control="beta"
            style={rangeStyle(
              rangeProgress(state.beta, 0, 0.99),
              "#c25a1f",
            )}
          >
            <input
              aria-label="Momentum beta"
              disabled={state.optimizer !== "momentum"}
              max={0.99}
              min={0}
              onChange={(event) =>
                applyControl({ beta: Number(event.target.value) })
              }
              step={0.01}
              type="range"
              value={state.beta}
            />
          </div>
          <output>{state.beta.toFixed(3)}</output>
        </label>
        <label className={styles.advancedControl}>
          <span>λ₁ {state.lambda[0].toFixed(1)}</span>
          <input
            aria-label="First curvature"
            max={20}
            min={0.5}
            onChange={(event) =>
              applyControl({ lambda: [Number(event.target.value), state.lambda[1]] })
            }
            step={0.1}
            type="range"
            value={state.lambda[0]}
          />
        </label>
        <label className={styles.advancedControl}>
          <span>λ₂ {state.lambda[1].toFixed(1)}</span>
          <input
            aria-label="Second curvature"
            max={20}
            min={0.5}
            onChange={(event) =>
              applyControl({ lambda: [state.lambda[0], Number(event.target.value)] })
            }
            step={0.1}
            type="range"
            value={state.lambda[1]}
          />
        </label>
        <label className={styles.advancedControl}>
          <span>Rotation {state.rotation}°</span>
          <input
            aria-label="Eigenbasis rotation"
            max={90}
            min={0}
            onChange={(event) => applyControl({ rotation: Number(event.target.value) })}
            step={1}
            type="range"
            value={state.rotation}
          />
        </label>
        <label className={`${styles.eigenToggle} ${styles.advancedControl}`}>
          <span>Eigenbasis</span>
          <input
            aria-label="Show eigenbasis"
            checked={state.showEigenbasis}
            onChange={(event) =>
              applyControl({ showEigenbasis: event.target.checked })
            }
            type="checkbox"
          />
        </label>
        <div className={styles.footerParameters}>
          <span>λ {state.lambda[0].toFixed(1)} / {state.lambda[1].toFixed(1)}</span>
          <span>rot {state.rotation}°</span>
        </div>
        {renderActions(styles.footerActions)}
      </div>
    </div>
  );
}
