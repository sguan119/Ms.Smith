import { QUADRATIC_CONSTANTS, multipliers } from "../../lib/sim/quadratic";
import { etaSliderProgress, type BenchSnapshot } from "./bench";
import { LossSurface } from "./LossSurface";
import { BENCH_BLUE, BENCH_PANEL, GREEN, MONO, MUTED, ORANGE } from "./theme";

// The bench, rebuilt at one intrinsic size and then scaled into whichever slot
// it currently occupies. Chrome, type scale and colours follow
// lib/benches/quadratic-optimizer/quadratic-optimizer.module.css; the readout
// column and the optimizer/beta controls are the ones that CSS keeps hidden
// until the panel is expanded, which is exactly when the film shows them.

// The panel is drawn once at this size and scaled into whatever slot it is in,
// so nothing re-flows on expand. The proportions are chosen so the loss surface
// is close to square: the product's own `unit` is driven by the panel's shorter
// side, and a squat wide plot wastes most of the room on empty basin.
export const BENCH_SIZE = { width: 824, height: 520 } as const;

const PAD = 14;
const CONTENT_WIDTH = BENCH_SIZE.width - PAD * 2; // 796
const PLOT = { left: PAD, top: 43, width: 520, height: 387 } as const;
const READOUT = { left: 546, top: 43, width: 264, height: 387 } as const;
const LEGEND_HEIGHT = 18;
const CONTROLS_A_TOP = 442;
const CONTROLS_B_TOP = 480;

const HAIRLINE = "rgb(27 25 23 / 10%)";

/**
 * Where the controls actually are, in bench space. The cursors point at these,
 * so they live next to the layout that produces them rather than being guessed
 * at from the other side of the film.
 */
export const BENCH_ANCHORS = {
  /** The eta slider's track; the thumb rides it by slider progress. */
  etaTrack: { left: 32, width: 228, y: CONTROLS_A_TOP + 15 },
  runButton: { x: 689, y: CONTROLS_B_TOP + 13 },
  presetPill: { x: 745, y: 22 },
  /** The `momentum-rescue` row once the menu is open. */
  presetOption: { x: 726, y: 149 },
  plotCentre: { x: PLOT.left + PLOT.width / 2, y: PLOT.top + PLOT.height / 2 },
  /** The whole panel's centre, for the click that expands it. */
  centre: { x: BENCH_SIZE.width / 2, y: BENCH_SIZE.height / 2 },
} as const;

export const etaThumbAt = (progress: number) => ({
  x: BENCH_ANCHORS.etaTrack.left + progress * BENCH_ANCHORS.etaTrack.width,
  y: BENCH_ANCHORS.etaTrack.y,
});

const Label: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({
  children,
  style,
}) => (
  <span
    style={{
      color: MUTED,
      display: "block",
      fontSize: 9,
      fontWeight: 400,
      ...style,
    }}
  >
    {children}
  </span>
);

const Value: React.FC<{
  children: React.ReactNode;
  danger?: boolean;
}> = ({ children, danger }) => (
  <b
    style={{
      color: danger ? ORANGE : "#4d4943",
      display: "block",
      fontSize: 11,
      fontWeight: 600,
      marginTop: 2,
    }}
  >
    {children}
  </b>
);

/** The product's range control: 4px track, filled to the value, 13px thumb. */
const Range: React.FC<{
  width: number;
  progress: number;
  color?: string;
  /** 0–1 position of the 2/λmax tick. Only the eta slider has one. */
  threshold?: number;
  /** 1 while a cursor is holding the thumb, which scales it as :hover does. */
  grabbed?: number;
  disabled?: boolean;
}> = ({ width, progress, color = ORANGE, threshold, grabbed = 0, disabled }) => (
  <div
    style={{
      height: 16,
      opacity: disabled ? 0.42 : 1,
      position: "relative",
      width,
    }}
  >
    <div
      style={{
        background: `linear-gradient(to right, ${color} 0 ${progress * 100}%, rgb(27 25 23 / 14%) ${progress * 100}% 100%)`,
        borderRadius: 999,
        height: 4,
        left: 0,
        position: "absolute",
        top: 6,
        width,
      }}
    />
    {threshold === undefined ? null : (
      <div
        style={{
          background: ORANGE,
          borderRadius: 1,
          height: 13,
          left: threshold * width - 1,
          opacity: 0.55,
          position: "absolute",
          top: 1,
          width: 2,
        }}
      />
    )}
    <div
      style={{
        background: "#ffffff",
        border: `2px solid ${color}`,
        borderRadius: "50%",
        boxShadow: "0 1px 4px rgb(27 25 23 / 22%)",
        height: 13,
        left: progress * width - 6.5,
        position: "absolute",
        scale: 1 + grabbed * 0.14,
        top: 1.5,
        width: 13,
      }}
    />
  </div>
);

/** The product's select: a small tan pill. */
const Pill: React.FC<{
  children: React.ReactNode;
  pressed?: number;
  width?: number;
}> = ({ children, pressed = 0, width }) => (
  <span
    style={{
      background: pressed > 0.5 ? "#fbe6d5" : "#fdf1e7",
      borderRadius: 999,
      color: "#a04a1a",
      display: "inline-block",
      fontFamily: MONO,
      fontSize: 10,
      fontWeight: 500,
      lineHeight: "13px",
      padding: "2px 8px",
      width,
    }}
  >
    {children}
  </span>
);

const Button: React.FC<{
  children: React.ReactNode;
  primary?: boolean;
  pressed?: number;
}> = ({ children, primary, pressed = 0 }) => (
  <span
    style={{
      background: primary
        ? pressed > 0.5
          ? "#1a6a56"
          : GREEN
        : pressed > 0.5
          ? "#f2efe9"
          : "#ffffff",
      border: primary ? `1px solid ${GREEN}` : "1px solid rgb(27 25 23 / 20%)",
      borderRadius: 6,
      color: primary ? "#ffffff" : "#4d4943",
      display: "inline-block",
      fontFamily: MONO,
      fontSize: 10,
      fontWeight: primary ? 500 : 400,
      letterSpacing: "0.02em",
      lineHeight: "14px",
      padding: "5px 8px",
      scale: 1 - pressed * 0.04,
    }}
  >
    {children}
  </span>
);

const Sparkline: React.FC<{
  values: number[];
  width: number;
  height: number;
}> = ({ values, width, height }) => {
  const finite = values.map((value) =>
    Number.isFinite(value) ? Math.log10(Math.max(value, 1e-8)) : 12,
  );
  const minimum = Math.min(...finite);
  const span = Math.max(Math.max(...finite) - minimum, 0.0001);
  const left = 9;
  const right = width - 9;
  const top = 16;
  const bottom = height - 8;
  const points =
    finite.length === 1
      ? [
          [left, (top + bottom) / 2],
          [right, (top + bottom) / 2],
        ]
      : finite.map((value, index) => [
          left + (index / (finite.length - 1)) * (right - left),
          bottom - ((value - minimum) / span) * (bottom - top),
        ]);
  const path = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

  return (
    <svg width={width} height={height} style={{ display: "block" }}>
      <text x={0} y={9} fill={MUTED} fontFamily={MONO} fontSize={8}>
        loss (log)
      </text>
      <line
        x1={left}
        y1={bottom}
        x2={right}
        y2={bottom}
        stroke="rgba(27, 25, 23, .1)"
        strokeDasharray="3 3"
      />
      <polygon
        points={`${points[0][0]},${bottom} ${path} ${points[points.length - 1][0]},${bottom}`}
        fill="rgba(194, 90, 31, .09)"
      />
      <polyline
        points={path}
        fill="none"
        stroke={ORANGE}
        strokeWidth={1.6}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
};

export type BenchPressed = {
  run?: number;
  preset?: number;
  etaGrab?: number;
};

export const BenchPanel: React.FC<{
  snapshot: BenchSnapshot;
  presetLabel: string;
  /** 0–1, the board_highlight ring on the ball. */
  highlight?: number;
  pressed?: BenchPressed;
  /** 0–1: the preset menu dropping open under Ms. Smith's cursor. */
  presetOpen?: number;
}> = ({
  snapshot,
  presetLabel,
  highlight = 0,
  pressed = {},
  presetOpen = 0,
}) => {
  const { params, lossHistory, step } = snapshot;
  const currentLoss = lossHistory[lossHistory.length - 1] ?? 0;
  const ratio = multipliers(params.eta, params.lambda);
  const etaDanger = !snapshot.stable;

  return (
    <div
      style={{
        background: "#ffffff",
        border: "1px solid rgb(27 25 23 / 12%)",
        borderRadius: 10,
        boxShadow: "0 10px 22px rgb(0 0 0 / 42%)",
        color: "#17231f",
        fontFamily: MONO,
        height: BENCH_SIZE.height,
        position: "relative",
        width: BENCH_SIZE.width,
      }}
    >
      {/* header */}
      <div
        style={{
          alignItems: "center",
          display: "flex",
          height: 17,
          justifyContent: "space-between",
          left: PAD,
          position: "absolute",
          top: PAD,
          width: CONTENT_WIDTH,
        }}
      >
        <span
          style={{
            color: BENCH_BLUE,
            fontSize: 10,
            fontWeight: 600,
            letterSpacing: "0.07em",
            textTransform: "uppercase",
          }}
        >
          Bench · quadratic-optimizer
        </span>
        <div style={{ position: "relative" }}>
          <Pill pressed={pressed.preset}>preset · {presetLabel}</Pill>
          {presetOpen > 0 ? (
            <div
              style={{
                background: "#ffffff",
                border: "1px solid rgb(27 25 23 / 16%)",
                borderRadius: 8,
                boxShadow: "0 12px 28px rgb(0 0 0 / 26%)",
                fontSize: 10,
                opacity: presetOpen,
                overflow: "hidden",
                position: "absolute",
                right: 0,
                top: 20,
                transformOrigin: "top right",
                scale: 0.94 + presetOpen * 0.06,
                width: 168,
              }}
            >
              {[
                "round-bowl",
                "same-eta-canyon",
                "knife-edge",
                "barely-unstable",
                "tiny-but-slow",
                "momentum-rescue",
              ].map((id) => (
                <div
                  key={id}
                  style={{
                    background:
                      id === "momentum-rescue" && presetOpen > 0.6
                        ? "#fdf1e7"
                        : "transparent",
                    color: id === "momentum-rescue" ? "#a04a1a" : "#4d4943",
                    padding: "4px 9px",
                  }}
                >
                  preset · {id}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* loss surface */}
      <div
        style={{
          background: BENCH_PANEL,
          border: `1px solid ${HAIRLINE}`,
          borderRadius: 7,
          boxShadow: highlight > 0 ? `inset 0 0 0 4px #ffd85c` : undefined,
          height: PLOT.height,
          left: PLOT.left,
          overflow: "hidden",
          position: "absolute",
          top: PLOT.top,
          width: PLOT.width,
        }}
      >
        <LossSurface
          snapshot={snapshot}
          width={PLOT.width - 2}
          height={PLOT.height - 2 - LEGEND_HEIGHT}
          highlight={highlight}
        />
        <small
          style={{
            color: MUTED,
            display: "block",
            fontSize: 8,
            lineHeight: "1.35",
            padding: "3px 7px 5px",
            whiteSpace: "nowrap",
          }}
        >
          λ₁={params.lambda[0].toFixed(1)} · λ₂={params.lambda[1].toFixed(1)} ·
          rot {Math.round(params.rotation)}° · dashed = eigendirections · orange
          arrow = next step
        </small>
      </div>

      {/* readouts */}
      <div
        style={{
          height: READOUT.height,
          left: READOUT.left,
          position: "absolute",
          top: READOUT.top,
          width: READOUT.width,
        }}
      >
        <Label style={{ fontWeight: 600, letterSpacing: "0.04em" }}>
          Readouts
        </Label>
        <div style={{ marginTop: 6 }}>
          <Label>λ₁ / λ₂</Label>
          <Value>
            {params.lambda[0].toFixed(1)} / {params.lambda[1].toFixed(1)}
          </Value>
        </div>
        {[0, 1].map((index) => (
          <div key={index} style={{ marginTop: 8, minHeight: 30 }}>
            <Label>multiplier r{index === 0 ? "₁" : "₂"}</Label>
            <Value danger={ratio[index] < 0}>
              {ratio[index].toFixed(3)}
              {Math.abs(ratio[index]) >= 1 ? (
                <em
                  style={{
                    color: "#8d3728",
                    display: "block",
                    fontSize: 9,
                    fontStyle: "normal",
                  }}
                >
                  diverging
                </em>
              ) : null}
            </Value>
          </div>
        ))}
        <div style={{ marginTop: 8 }}>
          <Label>peak overshoot</Label>
          <Value>{snapshot.maxOvershoot.toFixed(2)}×</Value>
        </div>
        <div
          style={{
            borderTop: `1px solid ${HAIRLINE}`,
            marginTop: 8,
            paddingTop: 8,
          }}
        >
          <Label>loss</Label>
          <Value>
            {Number.isFinite(currentLoss)
              ? currentLoss < 1000
                ? currentLoss.toFixed(2)
                : currentLoss.toExponential(1)
              : "∞"}
          </Value>
          <Label style={{ marginTop: 6 }}>step</Label>
          <Value>
            {step} / {QUADRATIC_CONSTANTS.maxSimulationSteps}
          </Value>
          <div style={{ marginTop: 4 }}>
            <Sparkline values={lossHistory} width={READOUT.width} height={46} />
          </div>
        </div>
        <div
          style={{
            borderTop: `1px solid ${HAIRLINE}`,
            marginTop: 6,
            paddingTop: 8,
          }}
        >
          <Label>stable?</Label>
          <em
            style={{
              color: snapshot.stable ? "#2d6b4d" : "#8d3728",
              display: "block",
              fontSize: 9,
              fontStyle: "normal",
              marginTop: 2,
            }}
          >
            {snapshot.stable ? "yes" : "no · diverging"}
          </em>
        </div>
      </div>

      {/* controls, first row */}
      <div
        style={{
          alignItems: "center",
          display: "flex",
          gap: 10,
          height: 30,
          left: PAD,
          position: "absolute",
          top: CONTROLS_A_TOP,
          width: CONTENT_WIDTH,
        }}
      >
        <span style={{ color: "#6f6a63", fontSize: 11, fontWeight: 500 }}>η</span>
        <Range
          width={228}
          progress={etaSliderProgress(params.eta)}
          threshold={etaSliderProgress(snapshot.criticalEta)}
          grabbed={pressed.etaGrab}
        />
        <output
          style={{
            color: etaDanger ? ORANGE : "#4d4943",
            fontSize: 11,
            fontWeight: 600,
            width: 44,
          }}
        >
          {params.eta.toFixed(3)}
        </output>
        <span style={{ color: "#6f6a63", fontSize: 11, marginLeft: 8 }}>
          Optimizer
        </span>
        <Pill width={104}>
          {params.optimizer === "momentum" ? "Momentum" : "GD"}
        </Pill>
        <span style={{ color: "#6f6a63", fontSize: 11, marginLeft: 8 }}>β</span>
        <Range
          width={132}
          progress={params.beta / 0.99}
          disabled={params.optimizer !== "momentum"}
        />
        <output style={{ color: "#4d4943", fontSize: 11, fontWeight: 600 }}>
          {params.beta.toFixed(3)}
        </output>
      </div>

      {/* controls, second row */}
      <div
        style={{
          alignItems: "center",
          display: "flex",
          height: 26,
          justifyContent: "space-between",
          left: PAD,
          position: "absolute",
          top: CONTROLS_B_TOP,
          width: CONTENT_WIDTH,
        }}
      >
        <span style={{ color: MUTED, fontSize: 10 }}>
          λ {params.lambda[0].toFixed(1)} / {params.lambda[1].toFixed(1)} · rot{" "}
          {Math.round(params.rotation)}° · start [
          {params.start[0].toFixed(1)}, {params.start[1].toFixed(1)}]
        </span>
        <span style={{ display: "flex", gap: 6 }}>
          <Button primary pressed={pressed.run}>
            {snapshot.running ? "Ⅱ pause" : "▶ run"}
          </Button>
          <Button>step</Button>
          <Button>reset</Button>
        </span>
      </div>
    </div>
  );
};
