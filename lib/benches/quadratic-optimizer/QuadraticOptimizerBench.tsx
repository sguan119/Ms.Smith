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
  isGdStable,
  loss,
  multipliers,
  norm,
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
        !isGdStable(state.eta, state.lambda)),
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

function drawArrow(
  context: CanvasRenderingContext2D,
  from: Vec2,
  to: Vec2,
  color: string,
  project: (point: Vec2) => Vec2,
) {
  const start = project(from);
  const end = project(to);
  context.strokeStyle = color;
  context.fillStyle = color;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(...start);
  context.lineTo(...end);
  context.stroke();
  const angle = Math.atan2(end[1] - start[1], end[0] - start[0]);
  context.beginPath();
  context.moveTo(...end);
  context.lineTo(
    end[0] - 8 * Math.cos(angle - Math.PI / 6),
    end[1] - 8 * Math.sin(angle - Math.PI / 6),
  );
  context.lineTo(
    end[0] - 8 * Math.cos(angle + Math.PI / 6),
    end[1] - 8 * Math.sin(angle + Math.PI / 6),
  );
  context.closePath();
  context.fill();
}

function renderCanvas(canvas: HTMLCanvasElement, state: RuntimeState) {
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (canvas.width !== width * ratio || canvas.height !== height * ratio) {
    canvas.width = width * ratio;
    canvas.height = height * ratio;
  }
  const context = canvas.getContext("2d");
  if (!context) return;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  context.fillStyle = "#faf8f4";
  context.fillRect(0, 0, width, height);
  const project = (point: Vec2): Vec2 => [
    width / 2 + (point[0] / QUADRATIC_CONSTANTS.plotExtent) * (width * 0.43),
    height / 2 - (point[1] / QUADRATIC_CONSTANTS.plotExtent) * (height * 0.43),
  ];

  const angle = (-state.rotation * Math.PI) / 180;
  const ratioAxes = Math.sqrt(
    Math.min(...state.lambda) / Math.max(...state.lambda),
  );
  for (const factor of [0.28, 0.46, 0.66, 0.88]) {
    context.save();
    context.translate(width / 2, height / 2);
    context.rotate(angle);
    context.scale(1, ratioAxes);
    context.strokeStyle = "rgba(87, 129, 171, .34)";
    context.lineWidth = 1.5;
    context.beginPath();
    context.ellipse(
      0,
      0,
      width * factor * 0.44,
      height * factor * 0.44,
      0,
      0,
      Math.PI * 2,
    );
    context.stroke();
    context.restore();
  }

  if (state.showEigenbasis) {
    const basisAngle = (state.rotation * Math.PI) / 180;
    const axis: Vec2 = [Math.cos(basisAngle) * 5, Math.sin(basisAngle) * 5];
    const other: Vec2 = [-axis[1], axis[0]];
    context.setLineDash([5, 5]);
    context.strokeStyle = "rgba(47, 93, 138, .42)";
    for (const value of [axis, other]) {
      context.beginPath();
      context.moveTo(...project(scale(value, -1)));
      context.lineTo(...project(value));
      context.stroke();
    }
    context.setLineDash([]);
  }

  context.strokeStyle = "#2f5d8a";
  context.lineWidth = 2.5;
  context.beginPath();
  state.trajectory.forEach((point, index) => {
    if (index === 0) context.moveTo(...project(point));
    else context.lineTo(...project(point));
  });
  context.stroke();

  const currentGradient = gradient(state.ball, state);
  const normalizedGradient =
    norm(currentGradient) > 0
      ? scale(currentGradient, Math.min(1.2, 1.8 / norm(currentGradient)))
      : currentGradient;
  drawArrow(
    context,
    state.ball,
    subtract(state.ball, normalizedGradient),
    "#376b8c",
    project,
  );
  const next = optimizerStep(state.ball, state.velocity, state);
  drawArrow(context, state.ball, next.point, "#e79c45", project);

  const ball = project(state.ball);
  context.fillStyle = "#c25a1f";
  context.strokeStyle = "#fff";
  context.lineWidth = 3;
  context.beginPath();
  context.arc(ball[0], ball[1], 7, 0, Math.PI * 2);
  context.fill();
  context.stroke();
}

function rangeProgress(value: number, min: number, max: number) {
  return `${Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))}%`;
}

function sparklineSegments(values: number[]): CSSProperties[] {
  const finite = values.map((value) =>
    Number.isFinite(value) ? Math.log10(Math.max(value, 1e-8)) : 12,
  );
  const minimum = Math.min(...finite);
  const maximum = Math.max(...finite);
  const span = Math.max(maximum - minimum, 0.0001);
  const points = finite.map((value, index) => ({
    x: finite.length === 1 ? 0 : (index / (finite.length - 1)) * 100,
    y: 86 - ((value - minimum) / span) * 72,
  }));

  if (points.length === 1) {
    return [{ left: "0%", top: "50%", width: "4px" }];
  }

  return points.slice(0, -1).map((point, index) => {
    const next = points[index + 1];
    const dx = next.x - point.x;
    const dy = next.y - point.y;
    return {
      left: `${point.x}%`,
      top: `${point.y}%`,
      width: `${Math.hypot(dx, dy)}%`,
      transform: `rotate(${Math.atan2(dy, dx)}rad)`,
    };
  });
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
  const [activePresetId, setActivePresetId] = useState(presetId);
  const stateRef = useRef(state);
  const listeners = useRef(new Set<(event: BenchEvent) => void>());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<number | null>(null);
  const lastStepAt = useRef(0);
  const eventBuffer = useRef<BenchEvent[]>([]);
  const summaryTimer = useRef<number | null>(null);

  stateRef.current = state;

  useEffect(() => {
    setActivePresetId(presetId);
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
    if (canvas) renderCanvas(canvas, state);
  }, [state, highlightedPart]);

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
  const currentMultipliers = multipliers(state.eta, state.lambda);
  const applyControl = (patch: QuadraticPatch) => resetWithPatch(patch);
  const etaLog = Math.log10(state.eta);
  const etaMinLog = Math.log10(QUADRATIC_CONSTANTS.etaMin);
  const etaMaxLog = Math.log10(QUADRATIC_CONSTANTS.etaMax);
  const etaThresholdLog = Math.log10(criticalEta(state.lambda));
  const etaDanger = !isGdStable(state.eta, state.lambda);
  const rangeStyle = (progress: string, color: string) =>
    ({
      "--range-progress": progress,
      "--range-color": color,
    }) as CSSProperties;

  return (
    <div className={styles.bench} data-part="bench-root">
      <header className={styles.header}>
        <div>
          <span>Bench · quadratic-optimizer</span>
          <strong>{state.optimizer.toUpperCase()}</strong>
          {activePresetId ? (
            <span className={styles.presetPill}>{activePresetId}</span>
          ) : null}
          <span className={styles.parameterPill}>
            λ {state.lambda[0].toFixed(1)} / {state.lambda[1].toFixed(1)}
          </span>
          <span className={styles.parameterPill}>rot {state.rotation}°</span>
        </div>
        <select
          aria-label="Preset"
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
          value=""
        >
          <option disabled value="">Switch preset…</option>
          {presets.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.label}
            </option>
          ))}
        </select>
      </header>

      <div className={styles.main}>
        <div className={styles.trajectoryPanel}>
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
            λ₁={state.lambda[0].toFixed(1)} · λ₂={state.lambda[1].toFixed(1)} ·
            rot {state.rotation}°
          </small>
        </div>
        <aside className={styles.readout}>
          <section data-part="eigenvalues">
            <span>Terrain</span>
            <b>λ {state.lambda[0].toFixed(2)} / {state.lambda[1].toFixed(2)}</b>
            <small>κ {conditionNumber(state.lambda).toFixed(1)} · {state.rotation}°</small>
          </section>
          <section data-part="multipliers">
            <span>Multipliers</span>
            <b className={styles.multiplierValues}>
              <i data-danger={currentMultipliers[0] < 0}>
                r₁ {currentMultipliers[0].toFixed(3)}
              </i>
              <i data-danger={currentMultipliers[1] < 0}>
                r₂ {currentMultipliers[1].toFixed(3)}
              </i>
            </b>
            <small>critical η {criticalEta(state.lambda).toFixed(3)}</small>
          </section>
          <section data-part="metrics">
            <span>Run</span>
            <b>{Number.isFinite(currentLoss) ? currentLoss.toFixed(4) : "∞"} loss</b>
            <small>{state.step} steps · path {state.pathLength.toFixed(2)}</small>
            <small>max overshoot {state.maxOvershoot.toFixed(2)}</small>
            <em data-stable={isGdStable(state.eta, state.lambda)}>
              {isGdStable(state.eta, state.lambda)
                ? "inside GD stable region"
                : "outside GD stable region"}
            </em>
          </section>
          <section className={styles.lossSparkline} data-part="loss-sparkline">
            <span>loss (log)</span>
            <div
              aria-label="Loss history sparkline"
              className={styles.sparklinePlot}
              role="img"
            >
              {sparklineSegments(state.lossHistory).map((style, index) => (
                <i
                  className={styles.sparklineSegment}
                  key={`${state.lossHistory.length}-${index}`}
                  style={style}
                />
              ))}
            </div>
          </section>
        </aside>
      </div>

      <div className={styles.controls}>
        <label className={styles.etaControl}>
          <span className={etaDanger ? styles.dangerValue : ""}>
            η <b>{state.eta.toFixed(3)}</b>
          </span>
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
                const eta = 10 ** Number(event.target.value);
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
        </label>
        <label>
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
        <label className={styles.betaControl}>
          <span>β {state.beta.toFixed(2)}</span>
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
        <div className={styles.actions}>
          <button
            className={styles.runButton}
            onClick={() => {
              setState((current) => ({ ...current, running: !current.running }));
              emit({ type: "run", timestamp: performance.now() });
            }}
            type="button"
          >
            {state.running ? "Ⅱ pause" : "▶ run"}
          </button>
          <button
            className={styles.secondaryButton}
            onClick={() => {
              setState((current) => advance({ ...current, running: false }));
              emit({ type: "step", timestamp: performance.now() });
            }}
            type="button"
          >
            step
          </button>
          <button
            className={styles.secondaryButton}
            onClick={() =>
              resetWithPatch(
                {},
                { type: "reset", timestamp: performance.now() },
              )
            }
            type="button"
          >
            reset
          </button>
        </div>
      </div>
    </div>
  );
}
