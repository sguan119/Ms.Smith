const RING_POINTS = 96;

/** Catmull-Rom through every point, closed, emitted as cubic beziers. */
const closedSpline = (points: { x: number; y: number }[]) => {
  const count = points.length;
  let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let index = 0; index < count; index++) {
    const previous = points[(index - 1 + count) % count];
    const start = points[index];
    const end = points[(index + 1) % count];
    const next = points[(index + 2) % count];
    const c1x = start.x + (end.x - previous.x) / 6;
    const c1y = start.y + (end.y - previous.y) / 6;
    const c2x = end.x - (next.x - start.x) / 6;
    const c2y = end.y - (next.y - start.y) / 6;
    path += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)} ${c2x.toFixed(2)} ${c2y.toFixed(2)} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
  }
  return `${path} Z`;
};

/** Wraps the spectrum around the circle so lobe boundaries stay continuous. */
const lobeAt = (bins: number[], angle: number) => {
  if (bins.length === 0) return 0;
  const position = (angle / (Math.PI * 2)) * bins.length;
  const low = Math.floor(position) % bins.length;
  const high = (low + 1) % bins.length;
  const blend = position - Math.floor(position);
  return bins[low] * (1 - blend) + bins[high] * blend;
};

const ring = ({
  radius,
  time,
  level,
  bins,
  phase,
}: {
  radius: number;
  time: number;
  level: number;
  bins: number[];
  phase: number;
}) => {
  const points: { x: number; y: number }[] = [];
  for (let index = 0; index < RING_POINTS; index++) {
    const angle = (index / RING_POINTS) * Math.PI * 2;
    const drift =
      Math.sin(angle * 3 + time * 1.1 + phase) * 0.036 +
      Math.sin(angle * 5 - time * 1.7 + phase) * 0.02 +
      Math.sin(angle * 2 + time * 0.6 + phase) * 0.028;
    const voice = lobeAt(bins, angle) * 0.17 * level;
    const breath = Math.sin(time * 0.85 + phase) * 0.016;
    const distance =
      radius *
      (1 + breath + drift * (0.45 + level * 1.6) + voice) *
      (1 + level * 0.09);
    points.push({
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance,
    });
  }
  return closedSpline(points);
};

export const Orb: React.FC<{
  frame: number;
  level: number;
  bins: number[];
  radius: number;
}> = ({ frame, level, bins, radius }) => {
  const time = frame / 30;
  const body = ring({ radius, time, level, bins, phase: 0 });
  const swirl = ring({ radius: radius * 0.74, time, level, bins, phase: 2.1 });
  const span = radius * 3;

  return (
    <svg
      width={span}
      height={span}
      viewBox={`${-span / 2} ${-span / 2} ${span} ${span}`}
    >
      <defs>
        <radialGradient id="cl-orb-halo">
          <stop offset="0%" stopColor="#7b7cf5" stopOpacity={0.34} />
          <stop offset="52%" stopColor="#5b52e8" stopOpacity={0.1} />
          <stop offset="100%" stopColor="#5b52e8" stopOpacity={0} />
        </radialGradient>
        <radialGradient
          id="cl-orb-body"
          cx={`${37 + Math.sin(time * 0.42) * 7}%`}
          cy={`${30 + Math.cos(time * 0.31) * 6}%`}
          r="76%"
        >
          <stop offset="0%" stopColor="#f2efff" />
          <stop offset="34%" stopColor="#a39dfa" />
          <stop offset="72%" stopColor="#6257e6" />
          <stop offset="100%" stopColor="#3a30bd" />
        </radialGradient>
        <radialGradient
          id="cl-orb-swirl"
          cx={`${58 - Math.sin(time * 0.53) * 12}%`}
          cy={`${64 - Math.cos(time * 0.47) * 10}%`}
          r="70%"
        >
          <stop offset="0%" stopColor="#ffffff" stopOpacity={0.5} />
          <stop offset="60%" stopColor="#b9b2ff" stopOpacity={0.16} />
          <stop offset="100%" stopColor="#8b81ff" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="cl-orb-sheen">
          <stop offset="0%" stopColor="#ffffff" stopOpacity={0.8} />
          <stop offset="100%" stopColor="#ffffff" stopOpacity={0} />
        </radialGradient>
        <filter id="cl-orb-soft" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation={radius * 0.12} />
        </filter>
        <filter id="cl-orb-bloom" x="-70%" y="-70%" width="240%" height="240%">
          <feGaussianBlur stdDeviation={radius * 0.26} />
        </filter>
      </defs>

      <circle
        r={radius * 1.35}
        fill="url(#cl-orb-halo)"
        opacity={0.5 + level * 0.5}
      />
      <path
        d={body}
        fill="url(#cl-orb-body)"
        filter="url(#cl-orb-bloom)"
        opacity={0.42 + level * 0.34}
      />
      <path d={body} fill="url(#cl-orb-body)" />
      <path d={swirl} fill="url(#cl-orb-swirl)" filter="url(#cl-orb-soft)" />
      <ellipse
        cx={Math.cos(time * 0.5) * radius * 0.24}
        cy={Math.sin(time * 0.37) * radius * 0.18 - radius * 0.22}
        rx={radius * 0.44}
        ry={radius * 0.34}
        fill="url(#cl-orb-sheen)"
        filter="url(#cl-orb-soft)"
        opacity={0.24 + level * 0.3}
      />
    </svg>
  );
};
