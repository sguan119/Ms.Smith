import { scriptedLevel } from "./Speech";
import { MS_SMITH_COLOR, ORB_FORM, PLATE } from "./theme";
import { EASE_IN_OUT, EASE_OUT, hash01, ramp } from "./timing";

// The teacher, in the same flat illustrated language as your self-view in the
// conversation strip (Memoji.tsx) — same skin, same dot eyes, same soft brows,
// the same refusal to be photographic. She is framed as a bust: head, shoulders
// and chest, shading off into the dark below. A full figure at this distance has
// to solve legs, feet and weight, and gets three pixels of face to do it with.
//
// She reads as being *in the room* rather than drawn on the board through two
// things, and neither of them is lighting: she casts a soft shadow onto the
// slate behind her, and she blinks, breathes and talks. Nothing chalked on a
// blackboard has ever thrown a shadow onto it.
//
// Her local box is 200 x 340 with her head centred at (100, 88); that head
// centre is pinned to where the orb condenses out of her.

type Point = [number, number];
type Polygon = Point[];
type Part = { points: Polygon; fill: string };

const HEAD_CENTRE: Point = [100, 88];

// --- palette, out of Memoji.tsx so the two faces are plainly the same hand ----

const SKIN = "#f2c6a0";
const SKIN_SHADE = "#e0ab84";
const HAIR = "#503726";
const CARDIGAN = "#5d5590";
const BLOUSE = "#ece4d6";
const EYE = "#2b2320";
const MOUTH = "#a95c4a";

/** Catmull-Rom through the control points, sampled into a closed polygon. */
const spline = (points: number[][], per = 7): Polygon => {
  const control: Polygon = points.map(([x, y]) => [x, y]);
  const count = control.length;
  const at = (index: number) => control[((index % count) + count) % count];
  const out: Polygon = [];
  for (let index = 0; index < count; index += 1) {
    const [x0, y0] = at(index - 1);
    const [x1, y1] = at(index);
    const [x2, y2] = at(index + 1);
    const [x3, y3] = at(index + 2);
    for (let step = 0; step < per; step += 1) {
      const t = step / per;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([
        0.5 * (2 * x1 + (x2 - x0) * t + (2 * x0 - 5 * x1 + 4 * x2 - x3) * t2 + (3 * x1 - x0 - 3 * x2 + x3) * t3),
        0.5 * (2 * y1 + (y2 - y0) * t + (2 * y0 - 5 * y1 + 4 * y2 - y3) * t2 + (3 * y1 - y0 - 3 * y2 + y3) * t3),
      ]);
    }
  }
  return out;
};

const ellipse = (cx: number, cy: number, rx: number, ry: number, steps = 44): Polygon =>
  Array.from({ length: steps }, (_, index): Point => {
    const angle = (index / steps) * Math.PI * 2;
    return [cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry];
  });

// Drawn back to front. Overlaps are how the shapes read as one person, so the
// order matters: hair behind, then neck, then the face over the top of it.
const PARTS: Part[] = [
  // her hair, long enough to fall either side of her jaw
  {
    fill: HAIR,
    points: spline([
      [100, 24], [130, 29], [151, 53], [158, 94], [156, 136], [150, 168], [139, 187],
      [122, 185], [117, 150], [104, 142], [96, 142], [83, 150], [78, 185],
      [61, 187], [50, 168], [44, 136], [42, 94], [49, 53], [70, 29],
    ]),
  },
  {
    fill: SKIN_SHADE,
    points: spline([[86, 124], [114, 124], [117, 158], [112, 178], [88, 178], [83, 158]]),
  },
  // Shoulders and chest, running off the bottom of the frame. The trapezius
  // goes out almost flat and the arms then drop close to vertical; curved all
  // the way round, a bust reads as a vase.
  {
    fill: CARDIGAN,
    points: spline([
      [100, 166], [124, 171], [147, 180], [165, 193], [176, 212],
      [184, 252], [190, 310], [193, 372], [7, 372], [10, 310], [16, 252],
      [24, 212], [35, 193], [53, 180], [76, 171],
    ]),
  },
  // the blouse under it, open at the throat
  {
    fill: BLOUSE,
    points: spline([[86, 168], [100, 212], [114, 168], [107, 163], [100, 173], [93, 163]]),
  },
  { fill: SKIN, points: ellipse(100, 88, 44, 50) },
  // and the front of her hair, over her forehead
  {
    fill: HAIR,
    points: spline([
      [56, 90], [57, 54], [76, 32], [102, 27], [130, 36], [144, 60], [145, 92],
      [138, 66], [118, 53], [94, 51], [72, 60], [62, 76],
    ]),
  },
];

const toPath = (polygon: Polygon) =>
  `${polygon.map(([x, y], index) => `${index === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`).join(" ")} Z`;

/** Where the board's light starts giving out on her, and where it has gone. */
const FALLOFF: readonly [number, number] = [226, 368];
/** 1 in the light, down to nearly nothing at the bottom of her chest. */
const litAt = (y: number) =>
  1 - 0.88 * Math.min(1, Math.max(0, (y - FALLOFF[0]) / (FALLOFF[1] - FALLOFF[0])));

/**
 * Her head pinned to where the orb forms, and big enough that she runs past the
 * bottom of the frame. Anything smaller ends inside the board's wooden surround
 * and reads as *mounted in* the blackboard rather than standing in front of it —
 * the surround has to pass behind her, not around her.
 */
const SCALE = 1.6;
const ORIGIN = {
  x: ORB_FORM.x - HEAD_CENTRE[0] * SCALE,
  y: ORB_FORM.y - HEAD_CENTRE[1] * SCALE,
};
const toPlate = ([x, y]: Point): Point => [
  ORIGIN.x + x * SCALE,
  ORIGIN.y + y * SCALE,
];

// --- the dust she comes apart into -------------------------------------------

const inside = (polygon: Polygon, x: number, y: number) => {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      hit = !hit;
    }
  }
  return hit;
};

const BOUNDS = PARTS.flatMap((part) => part.points).reduce(
  (box, [x, y]) => ({
    x0: Math.min(box.x0, x),
    x1: Math.max(box.x1, x),
    y0: Math.min(box.y0, y),
    y1: Math.max(box.y1, y),
  }),
  { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity },
);

/**
 * Sampled over her *area*, and each mote keeps the colour of whatever part of
 * her it came from — hair stays hair, skin stays skin — until the orb starts
 * pulling. She comes apart into herself before she becomes something else.
 */
const MOTES = 900;
const SEEDS: { index: number; at: Point; fill: string; lit: number }[] = [];
for (let tries = 0; SEEDS.length < MOTES && tries < MOTES * 24; tries += 1) {
  const x = BOUNDS.x0 + hash01(tries * 2 + 1) * (BOUNDS.x1 - BOUNDS.x0);
  const y = BOUNDS.y0 + hash01(tries * 2 + 2) * (BOUNDS.y1 - BOUNDS.y0);
  // last part wins, which is the one actually visible at that point
  let fill: string | null = null;
  for (const part of PARTS) if (inside(part.points, x, y)) fill = part.fill;
  if (fill) {
    // Motes off the part of her the light never reached come away dim, so the
    // cloud has the same shape in value that she did.
    SEEDS.push({ index: SEEDS.length, at: toPlate([x, y]), fill, lit: litAt(y) });
  }
}

export const TeacherFigure: React.FC<{
  /** Film seconds: her breath, her blink, and her mouth. */
  t: number;
  /** 0–1: she lets go and becomes dust. */
  dissolve: number;
  /** 0–1: the dust gathers where the orb is about to be. */
  converge: number;
}> = ({ t, dissolve, converge }) => {
  // Under two pixels of each on screen, and the whole difference between a
  // person and a sticker.
  const breath = Math.sin(t * 1.15) * 1.5;
  const sway = Math.sin(t * 0.42 + 1.1) * 0.3;
  // an occasional blink, on the same trick the memoji uses
  const blink = hash01(Math.floor(t * 1.6) + 41) > 0.93 ? 0.14 : 1;
  // and her mouth moves when, and only when, she is the one talking
  const open = scriptedLevel(t, "teacher") * 11;

  return (
    <svg
      width={PLATE.width}
      height={PLATE.height}
      viewBox={`0 0 ${PLATE.width} ${PLATE.height}`}
      style={{ left: 0, position: "absolute", top: 0 }}
    >
      <defs>
        {/* sRGB, not the filter default: a linearRGB round trip bands the dark
            end of the shadow and throws colour into it. */}
        <filter
          id="teacher-cast"
          colorInterpolationFilters="sRGB"
          x="-20%"
          y="-15%"
          width="145%"
          height="135%"
        >
          <feGaussianBlur stdDeviation={9} />
        </filter>
        {/* The room's light comes off the board, so it gives out below her
            chest. This is a darkening, not a fade to nothing: fading her out
            made the bottom of the board look like the edge she stops at. */}
        <linearGradient
          id="teacher-falloff"
          gradientUnits="userSpaceOnUse"
          x1={0}
          y1={FALLOFF[0]}
          x2={0}
          y2={FALLOFF[1]}
        >
          <stop offset="0" stopColor="#05080a" stopOpacity={0} />
          <stop offset="0.5" stopColor="#05080a" stopOpacity={0.52} />
          <stop offset="1" stopColor="#05080a" stopOpacity={0.97} />
        </linearGradient>
        <clipPath id="teacher-body">
          {PARTS.map((part, index) => (
            <path key={index} d={toPath(part.points)} />
          ))}
        </clipPath>
      </defs>

      {dissolve < 1 ? (
        <g
          transform={`translate(${ORIGIN.x} ${ORIGIN.y + breath}) scale(${SCALE}) rotate(${sway} 100 340)`}
          // She holds for a beat after the dust starts leaving her, so the two
          // states overlap instead of cutting.
          opacity={1 - ramp(dissolve, [0.22, 1])}
        >
          {/* Her shadow on the slate. This one shape is what puts her in front
              of the board instead of on it. */}
          <g filter="url(#teacher-cast)" opacity={0.55} transform="translate(18 12)">
            {PARTS.map((part, index) => (
              <path key={index} d={toPath(part.points)} fill="#05080a" />
            ))}
          </g>

          <g>
            {PARTS.map((part, index) => (
              <path key={index} d={toPath(part.points)} fill={part.fill} />
            ))}

            {/* eyes, brows, and a mouth that rests in a smile */}
            <g fill={EYE}>
              <ellipse cx={83} cy={90} rx={5.2} ry={6.4 * blink} />
              <ellipse cx={117} cy={90} rx={5.2} ry={6.4 * blink} />
            </g>
            <g
              stroke={HAIR}
              strokeWidth={3.1}
              strokeLinecap="round"
              fill="none"
              opacity={0.9}
            >
              <path d="M 72 71 C 76 66 90 66 94 71" />
              <path d="M 106 71 C 110 66 124 66 128 71" />
            </g>
            <path
              d={`M 84 114 Q 100 123 116 114 Q 100 ${126.5 + open} 84 114 Z`}
              fill={MOUTH}
            />
          </g>

          {/* the light giving out down her chest, clipped to her own shape */}
          <g clipPath="url(#teacher-body)">
            <rect
              x={-40}
              y={FALLOFF[0]}
              width={280}
              height={FALLOFF[1] - FALLOFF[0]}
              fill="url(#teacher-falloff)"
            />
          </g>
        </g>
      ) : null}

      {dissolve > 0
        ? SEEDS.map(({ index, at, fill, lit }) => {
            // Each mote lets go at its own moment, drifts, then is pulled in.
            const release = hash01(index) * 0.45;
            const loose = ramp(dissolve, [release, release + 0.5], [0, 1], {
              easing: EASE_OUT,
            });
            const pull = ramp(
              converge,
              [hash01(index + 7) * 0.3, 0.72 + hash01(index + 7) * 0.28],
              [0, 1],
              { easing: EASE_IN_OUT },
            );
            if (loose <= 0) return null;

            const angle = hash01(index + 13) * Math.PI * 2;
            const spread = 14 + hash01(index + 19) * 62;
            const drift = {
              x: at[0] + Math.cos(angle) * spread * loose,
              y: at[1] + Math.sin(angle) * spread * loose * 0.7 + 22 * loose * loose,
            };
            // Converge into the orb's whole volume, not onto a single point, so
            // the dust reads as a body forming rather than a vacuum cleaner.
            // The radius is square-rooted because a uniform one puts every mote
            // on a shell: at this many of them that lands as a hoop, not a head.
            const reach = ORB_FORM.radius * 0.88 * Math.sqrt(hash01(index + 3));
            const landing = {
              x: ORB_FORM.x + Math.cos(angle) * reach,
              y: ORB_FORM.y + Math.sin(angle) * reach,
            };
            const x = drift.x + (landing.x - drift.x) * pull;
            const y = drift.y + (landing.y - drift.y) * pull;
            const radius = (1.4 + hash01(index + 29) * 2.6) * (1 - pull * 0.3);

            return (
              <circle
                key={index}
                cx={x}
                cy={y}
                r={radius}
                fill={pull > 0.55 ? MS_SMITH_COLOR : fill}
                opacity={
                  (0.5 + hash01(index + 37) * 0.45) *
                  // shadowed motes come back up as the orb takes them
                  (lit + (1 - lit) * pull) *
                  loose *
                  (1 - Math.max(0, (pull - 0.84) / 0.16))
                }
              />
            );
          })
        : null}
    </svg>
  );
};
