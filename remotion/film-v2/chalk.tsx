import { CHALK, SERIF } from "./theme";
import { hash01, ramp } from "./timing";

// Chalk primitives shared by the dream classroom (Act 1), the teacher's line
// work, and the board the narrator writes on (Act 6). One turbulence filter
// roughens every edge so nothing on the board looks vector-clean, and each
// stroke draws itself from a 0–1 progress value rather than a CSS animation, so
// it is seekable.

export const ChalkDefs: React.FC<{ id: string; scale?: number }> = ({
  id,
  scale = 1.6,
}) => (
  <defs>
    <filter id={`${id}-rough`} x="-12%" y="-12%" width="124%" height="124%">
      <feTurbulence
        type="fractalNoise"
        baseFrequency="0.62"
        numOctaves={3}
        seed={7}
        result="noise"
      />
      <feDisplacementMap
        in="SourceGraphic"
        in2="noise"
        scale={scale}
        xChannelSelector="R"
        yChannelSelector="G"
      />
    </filter>
    <filter id={`${id}-dust`} x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation={1.1} />
    </filter>
  </defs>
);

/**
 * One chalk stroke. `progress` draws it on; `erase` wipes it off from the same
 * end, so a stroke can be written and later rubbed out without a second path.
 */
export const ChalkStroke: React.FC<{
  d: string;
  progress?: number;
  width?: number;
  opacity?: number;
  color?: string;
  filterId?: string;
  /** Pass a per-stroke seed to jitter the grit so strokes do not look cloned. */
  seed?: number;
}> = ({
  d,
  progress = 1,
  width = 2.4,
  opacity = 0.86,
  color = CHALK,
  filterId,
  seed = 0,
}) => {
  if (progress <= 0) return null;
  const grit = 0.6 + hash01(seed) * 0.5;
  return (
    <g
      filter={filterId ? `url(#${filterId}-rough)` : undefined}
      opacity={opacity}
    >
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        strokeDasharray={1}
        strokeDashoffset={1 - progress}
      />
      {/* A fainter, wider pass reads as chalk dust sitting beside the line. */}
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={width * (1.7 + grit)}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={0.13 * grit}
        pathLength={1}
        strokeDasharray={1}
        strokeDashoffset={1 - progress}
      />
    </g>
  );
};

/**
 * Handwriting. Each line is revealed by a left-to-right wipe, staggered down the
 * block, which is what writing looks like from the back of a classroom.
 */
export const ChalkWriting: React.FC<{
  /** Unique per block on the page: each line gets its own clip path from it. */
  id: string;
  lines: string[];
  /** 0–1 across the whole block. */
  progress: number;
  x: number;
  y: number;
  fontSize: number;
  lineHeight?: number;
  color?: string;
  opacity?: number;
  weight?: number;
  /** Slight per-line tilt, because nobody writes level on a blackboard. */
  tilt?: number;
  filterId?: string;
}> = ({
  id,
  lines,
  progress,
  x,
  y,
  fontSize,
  lineHeight = 1.34,
  color = CHALK,
  opacity = 0.9,
  weight = 400,
  tilt = 0.5,
  filterId,
}) => {
  const share = 1 / lines.length;
  return (
    <g filter={filterId ? `url(#${filterId}-rough)` : undefined}>
      {lines.map((line, index) => {
        const local = ramp(progress, [index * share, (index + 1) * share]);
        if (local <= 0) return null;
        const lineY = y + index * fontSize * lineHeight;
        const angle = (hash01(index + 3) - 0.5) * tilt * 2;
        return (
          <g key={index} transform={`rotate(${angle} ${x} ${lineY})`}>
            <clipPath id={`chalk-${id}-${index}`}>
              <rect
                x={x - 6}
                y={lineY - fontSize}
                width={local * (line.length * fontSize * 0.62 + 24)}
                height={fontSize * 1.6}
              />
            </clipPath>
            <text
              x={x}
              y={lineY}
              clipPath={`url(#chalk-${id}-${index})`}
              fill={color}
              fontFamily={SERIF}
              fontSize={fontSize}
              fontWeight={weight}
              opacity={opacity}
            >
              {line}
            </text>
          </g>
        );
      })}
    </g>
  );
};

/** A drifting mote of chalk dust. Used by the morph and the eraser. */
export const dustMote = (seed: number, progress: number) => {
  const angle = hash01(seed) * Math.PI * 2;
  const speed = 12 + hash01(seed + 11) * 46;
  const fall = hash01(seed + 23) * 26;
  return {
    dx: Math.cos(angle) * speed * progress,
    dy: Math.sin(angle) * speed * progress * 0.5 + fall * progress * progress,
    radius: 0.7 + hash01(seed + 31) * 1.5,
    opacity: (1 - progress) * (0.35 + hash01(seed + 41) * 0.5),
  };
};
