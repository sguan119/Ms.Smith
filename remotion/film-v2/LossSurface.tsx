import {
  gradient,
  norm,
  optimizerStep,
  QUADRATIC_CONSTANTS,
  scale as scaleVec,
  subtract,
  add,
  type Vec2,
} from "../../lib/sim/quadratic";
import type { BenchSnapshot } from "./bench";
import { BENCH_PANEL, MONO } from "./theme";

// An SVG port of renderCanvas() in QuadraticOptimizerBench.tsx. Same iso-loss
// family, same eigendirection dashes, same blue trace with fading dots, same
// orange step arrow with its double chevron when the step overruns the plot.
// SVG rather than <canvas> because Remotion renders frames out of order and a
// canvas would have to be repainted imperatively on every seek.

const EXTENT = QUADRATIC_CONSTANTS.plotExtent;

type ArrowProps = {
  from: Vec2;
  to: Vec2;
  color: string;
  head: number;
  width: number;
  dash?: string;
  truncated?: boolean;
  opacity?: number;
};

const Arrow: React.FC<ArrowProps> = ({
  from,
  to,
  color,
  head,
  width,
  dash,
  truncated,
  opacity = 1,
}) => {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  if (Math.hypot(dx, dy) < 2) return null;
  const angle = Math.atan2(dy, dx);
  const shaftEnd: Vec2 = [
    to[0] - Math.cos(angle) * head * 0.7,
    to[1] - Math.sin(angle) * head * 0.7,
  ];
  const chevron = (tip: Vec2) =>
    [
      `M ${tip[0]} ${tip[1]}`,
      `L ${tip[0] - head * Math.cos(angle - Math.PI / 7)} ${tip[1] - head * Math.sin(angle - Math.PI / 7)}`,
      `L ${tip[0] - head * 0.62 * Math.cos(angle)} ${tip[1] - head * 0.62 * Math.sin(angle)}`,
      `L ${tip[0] - head * Math.cos(angle + Math.PI / 7)} ${tip[1] - head * Math.sin(angle + Math.PI / 7)}`,
      "Z",
    ].join(" ");

  return (
    <g opacity={opacity}>
      <line
        x1={from[0]}
        y1={from[1]}
        x2={shaftEnd[0]}
        y2={shaftEnd[1]}
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
        strokeDasharray={dash}
      />
      <path d={chevron(to)} fill={color} />
      {truncated ? (
        <path
          d={chevron([
            to[0] - Math.cos(angle) * head * 0.85,
            to[1] - Math.sin(angle) * head * 0.85,
          ])}
          fill={color}
          opacity={0.45}
        />
      ) : null}
    </g>
  );
};

export const LossSurface: React.FC<{
  snapshot: BenchSnapshot;
  width: number;
  height: number;
  /** 0–1; the yellow ring the director's board_highlight puts on the ball. */
  highlight?: number;
}> = ({ snapshot, width, height, highlight = 0 }) => {
  const { params, trajectory } = snapshot;
  const shortest = Math.min(width, height);
  const unit = (shortest * 0.84) / (2 * EXTENT);
  const centre: Vec2 = [width / 2, height / 2];
  const project = (point: Vec2): Vec2 => [
    centre[0] + point[0] * unit,
    centre[1] - point[1] * unit,
  ];

  const angle = (params.rotation * Math.PI) / 180;
  const basis: Vec2 = [Math.cos(angle), Math.sin(angle)];
  const orthogonal: Vec2 = [-basis[1], basis[0]];

  const shapeAlongBasis = 1 / Math.sqrt(params.lambda[0]);
  const shapeAlongOrthogonal = 1 / Math.sqrt(params.lambda[1]);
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
  const levels = 9;

  const ball = trajectory[trajectory.length - 1];
  const projectedBall = project(ball);
  const margin = 16;
  const offPlot =
    projectedBall[0] < margin ||
    projectedBall[0] > width - margin ||
    projectedBall[1] < margin ||
    projectedBall[1] > height - margin;
  const marker: Vec2 = offPlot
    ? [
        Math.min(Math.max(projectedBall[0], margin), width - margin),
        Math.min(Math.max(projectedBall[1], margin), height - margin),
      ]
    : projectedBall;
  const ballRadius = 6.5;

  const currentGradient = gradient(ball, params);
  const gradientLength = norm(currentGradient);
  const next = optimizerStep(ball, snapshot.velocity, params);
  const stepVector = subtract(next.point, ball);
  const stepLength = norm(stepVector);
  const reachLimit = EXTENT * 0.6;
  const truncated = stepLength > reachLimit;

  const trace = trajectory
    .map((point) => project(point))
    .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");
  const every = Math.max(1, Math.ceil(trajectory.length / 26));
  const lastIndex = trajectory.length - 1;
  const reach = Math.hypot(width, height) / unit;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{ display: "block" }}
    >
      <rect width={width} height={height} fill={BENCH_PANEL} />
      <g stroke="rgba(27, 25, 23, .07)" strokeWidth={1}>
        <line x1={0} y1={centre[1]} x2={width} y2={centre[1]} />
        <line x1={centre[0]} y1={0} x2={centre[0]} y2={height} />
      </g>

      {/* Outer ring first, so the translucent fills stack into a basin. */}
      <g transform={`translate(${centre[0]} ${centre[1]}) rotate(${-params.rotation})`}>
        {Array.from({ length: levels }, (_, index) => levels - index).map(
          (level) => {
            const fraction = level / levels;
            return (
              <ellipse
                key={level}
                cx={0}
                cy={0}
                rx={shapeAlongBasis * outer * fraction * unit}
                ry={shapeAlongOrthogonal * outer * fraction * unit}
                fill="rgba(47, 93, 138, .022)"
                stroke={`rgba(47, 93, 138, ${(0.2 + (levels - level) * 0.026).toFixed(3)})`}
                strokeWidth={1}
              />
            );
          },
        )}
      </g>

      {params.showEigenbasis ? (
        <g stroke="rgba(47, 93, 138, .52)" strokeWidth={1} strokeDasharray="5 4">
          {[basis, orthogonal].map((direction, index) => {
            const far = scaleVec(direction, reach);
            const a = project(scaleVec(far, -1));
            const b = project(far);
            return (
              <line key={index} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
            );
          })}
        </g>
      ) : null}

      {params.showEigenbasis
        ? [
            { direction: basis, text: `v₁ (λ=${params.lambda[0].toFixed(1)})` },
            {
              direction: orthogonal,
              text: `v₂ (λ=${params.lambda[1].toFixed(1)})`,
            },
          ].map(({ direction, text }) => {
            const radius = shortest * 0.46;
            const x = centre[0] + direction[0] * radius - direction[1] * 13;
            const y = centre[1] - direction[1] * radius - direction[0] * 13;
            return (
              <text
                key={text}
                x={x}
                y={y}
                fill="rgba(47, 93, 138, .62)"
                fontFamily={MONO}
                fontSize={11}
                textAnchor="middle"
                dominantBaseline="middle"
                style={{
                  paintOrder: "stroke",
                  stroke: BENCH_PANEL,
                  strokeWidth: 6,
                  strokeLinejoin: "round",
                }}
              >
                {text}
              </text>
            );
          })
        : null}

      {trajectory.length > 1 ? (
        <polyline
          points={trace}
          fill="none"
          stroke="#2f5d8a"
          strokeWidth={2.2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ) : null}

      {trajectory.map((point, index) => {
        if (index % every !== 0 && index !== lastIndex) return null;
        const [x, y] = project(point);
        return (
          <circle
            key={index}
            cx={x}
            cy={y}
            r={3.2}
            fill="#2f5d8a"
            opacity={0.45 + 0.55 * (index / Math.max(1, lastIndex))}
          />
        );
      })}

      <circle cx={project([0, 0])[0]} cy={project([0, 0])[1]} r={3.4} fill="#1b1917" />

      {!offPlot && gradientLength > 1e-6 ? (
        <Arrow
          from={projectedBall}
          to={project(
            subtract(
              ball,
              scaleVec(
                currentGradient,
                Math.max(0.55, Math.min(2.2, gradientLength * 0.32)) /
                  gradientLength,
              ),
            ),
          )}
          color="rgba(55, 107, 140, .58)"
          dash="3 3"
          head={7}
          width={1.6}
        />
      ) : null}

      {!offPlot ? (
        <Arrow
          from={projectedBall}
          to={project(
            truncated
              ? add(ball, scaleVec(stepVector, reachLimit / stepLength))
              : next.point,
          )}
          color="#c25a1f"
          head={9}
          width={2.4}
          truncated={truncated}
        />
      ) : null}

      {highlight > 0 ? (
        <circle
          cx={marker[0]}
          cy={marker[1]}
          r={ballRadius + 6 + (1 - highlight) * 26}
          fill="none"
          stroke="#ffd85c"
          strokeWidth={4}
          opacity={highlight}
        />
      ) : null}

      <circle
        cx={marker[0]}
        cy={marker[1]}
        r={ballRadius * 2.1}
        fill="rgba(194, 90, 31, .14)"
      />

      {offPlot ? (
        <g>
          <circle
            cx={marker[0]}
            cy={marker[1]}
            r={ballRadius}
            fill="none"
            stroke="#c25a1f"
            strokeWidth={2}
          />
          {(() => {
            const outward = Math.atan2(
              marker[1] - centre[1],
              marker[0] - centre[0],
            );
            const points = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]
              .map(
                (turn) =>
                  `${marker[0] + Math.cos(outward + turn) * ballRadius * 0.62},${
                    marker[1] + Math.sin(outward + turn) * ballRadius * 0.62
                  }`,
              )
              .join(" ");
            return (
              <>
                <polygon points={points} fill="#c25a1f" />
                <text
                  x={marker[0] - Math.cos(outward) * 34}
                  y={marker[1] - Math.sin(outward) * 22}
                  fill="#c25a1f"
                  fontFamily={MONO}
                  fontSize={11}
                  textAnchor="middle"
                  dominantBaseline="middle"
                >
                  off plot
                </text>
              </>
            );
          })()}
        </g>
      ) : (
        <circle
          cx={marker[0]}
          cy={marker[1]}
          r={ballRadius}
          fill="#c25a1f"
          stroke="#ffffff"
          strokeWidth={2}
        />
      )}
    </svg>
  );
};
