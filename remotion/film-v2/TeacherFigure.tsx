import { ChalkDefs, ChalkStroke } from "./chalk";
import { ADA_COLOR, CHALK, ORB_FORM, PLATE } from "./theme";
import { EASE_IN_OUT, EASE_OUT, hash01, ramp } from "./timing";

// The teacher, as a chalk line drawing, in her own 170x350 box. She is defined
// as polylines rather than SVG path strings because the morph needs to sample
// points along her: the same arrays draw the figure and seed the dust that
// becomes the orb.

type Stroke = [number, number][];

const HEAD_CENTRE = [85, 44] as const;
const circle = (cx: number, cy: number, r: number, from = 0, to = 1): Stroke =>
  Array.from({ length: 22 }, (_, index) => {
    const angle = (from + ((to - from) * index) / 21) * Math.PI * 2 - Math.PI / 2;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
  });

const STROKES: Stroke[] = [
  // head, hair, a bun
  circle(HEAD_CENTRE[0], HEAD_CENTRE[1], 22),
  [
    [62, 36],
    [68, 24],
    [82, 19],
    [98, 21],
    [107, 31],
  ],
  circle(105, 22, 8),
  // neck and shoulders
  [
    [85, 66],
    [85, 78],
  ],
  [
    [55, 88],
    [70, 79],
    [85, 77],
    [100, 79],
    [115, 88],
  ],
  // collar
  [
    [75, 82],
    [85, 96],
    [95, 82],
  ],
  // her right arm hangs; her left is up at the board, holding chalk
  [
    [55, 88],
    [46, 122],
    [40, 158],
  ],
  [
    [115, 88],
    [133, 110],
    [151, 94],
  ],
  [
    [151, 94],
    [160, 87],
  ],
  // coat
  [
    [55, 88],
    [51, 150],
    [47, 214],
  ],
  [
    [115, 88],
    [119, 150],
    [123, 214],
  ],
  [
    [47, 214],
    [123, 214],
  ],
  // legs and shoes
  [
    [66, 214],
    [64, 288],
  ],
  [
    [104, 214],
    [106, 288],
  ],
  [
    [56, 291],
    [75, 291],
  ],
  [
    [97, 291],
    [116, 291],
  ],
];

const toPath = (stroke: Stroke) =>
  stroke
    .map(([x, y], index) => `${index === 0 ? "M" : "L"} ${x} ${y}`)
    .join(" ");

/** Total polyline length, used to spread the dust evenly over her. */
const lengthOf = (stroke: Stroke) => {
  let total = 0;
  for (let index = 1; index < stroke.length; index += 1) {
    total += Math.hypot(
      stroke[index][0] - stroke[index - 1][0],
      stroke[index][1] - stroke[index - 1][1],
    );
  }
  return total;
};

const pointAt = (stroke: Stroke, fraction: number): [number, number] => {
  const target = lengthOf(stroke) * fraction;
  let walked = 0;
  for (let index = 1; index < stroke.length; index += 1) {
    const segment = Math.hypot(
      stroke[index][0] - stroke[index - 1][0],
      stroke[index][1] - stroke[index - 1][1],
    );
    if (walked + segment >= target) {
      const k = segment === 0 ? 0 : (target - walked) / segment;
      return [
        stroke[index - 1][0] + (stroke[index][0] - stroke[index - 1][0]) * k,
        stroke[index - 1][1] + (stroke[index][1] - stroke[index - 1][1]) * k,
      ];
    }
    walked += segment;
  }
  return stroke[stroke.length - 1];
};

/** Where she stands on the plate: centred under the orb, feet on the floor. */
const SCALE = 1.02;
const FEET_Y = 760;
const ORIGIN = {
  x: ORB_FORM.x - HEAD_CENTRE[0] * SCALE,
  y: FEET_Y - 350 * SCALE,
};
const toPlate = ([x, y]: [number, number]) => ({
  x: ORIGIN.x + x * SCALE,
  y: ORIGIN.y + y * SCALE,
});

// Dense enough, and drawn large enough, that the cloud still reads as her
// silhouette for the first half-second after the line work lets go.
const MOTES = 420;
const TOTAL_LENGTH = STROKES.reduce((sum, stroke) => sum + lengthOf(stroke), 0);

/** Fixed sample of points along her outline — the dust, before it moves. */
const SEEDS = Array.from({ length: MOTES }, (_, index) => {
  const target = (index / MOTES) * TOTAL_LENGTH;
  let walked = 0;
  for (const stroke of STROKES) {
    const length = lengthOf(stroke);
    if (walked + length >= target) {
      return {
        index,
        at: toPlate(pointAt(stroke, length === 0 ? 0 : (target - walked) / length)),
      };
    }
    walked += length;
  }
  return { index, at: toPlate(STROKES[0][0]) };
});

export const TeacherFigure: React.FC<{
  /** 0–1: her line work draws itself on. */
  draw: number;
  /** 0–1: the lines let go and become dust. */
  dissolve: number;
  /** 0–1: the dust gathers where the orb is about to be. */
  converge: number;
}> = ({ draw, dissolve, converge }) => {
  const cumulative: number[] = [];
  let walked = 0;
  for (const stroke of STROKES) {
    cumulative.push(walked / TOTAL_LENGTH);
    walked += lengthOf(stroke);
  }

  return (
    <svg
      width={PLATE.width}
      height={PLATE.height}
      viewBox={`0 0 ${PLATE.width} ${PLATE.height}`}
      style={{ left: 0, position: "absolute", top: 0 }}
    >
      <ChalkDefs id="teacher" scale={1.9} />

      {dissolve < 1 ? (
        <g
          transform={`translate(${ORIGIN.x} ${ORIGIN.y}) scale(${SCALE})`}
          // She holds for a beat after the dust starts leaving her, so the two
          // states overlap instead of cutting.
          opacity={1 - ramp(dissolve, [0.22, 1])}
        >
          {STROKES.map((stroke, index) => (
            <ChalkStroke
              key={index}
              d={toPath(stroke)}
              // She is drawn head first, in the order the strokes are listed.
              progress={ramp(draw, [
                cumulative[index] * 0.85,
                cumulative[index] * 0.85 + 0.18,
              ])}
              seed={index}
              width={2.5}
              filterId="teacher"
            />
          ))}
        </g>
      ) : null}

      {dissolve > 0
        ? SEEDS.map(({ index, at }) => {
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
              x: at.x + Math.cos(angle) * spread * loose,
              y: at.y + Math.sin(angle) * spread * loose * 0.7 + 22 * loose * loose,
            };
            // Converge on a ring just inside the orb, not on a single point, so
            // the dust reads as skin forming rather than a vacuum cleaner.
            const landing = {
              x:
                ORB_FORM.x +
                Math.cos(angle) * ORB_FORM.radius * (0.35 + hash01(index + 3) * 0.5),
              y:
                ORB_FORM.y +
                Math.sin(angle) * ORB_FORM.radius * (0.35 + hash01(index + 3) * 0.5),
            };
            const x = drift.x + (landing.x - drift.x) * pull;
            const y = drift.y + (landing.y - drift.y) * pull;
            const radius = (1.7 + hash01(index + 29) * 3.1) * (1 - pull * 0.3);

            return (
              <circle
                key={index}
                cx={x}
                cy={y}
                r={radius}
                // Chalk while it is still hers; her colour only once it is being
                // pulled into the orb.
                fill={pull > 0.6 ? ADA_COLOR : CHALK}
                opacity={
                  (0.48 + hash01(index + 37) * 0.46) *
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

/**
 * The lectern she teaches from, drawn in the same chalk, standing to her right
 * and slightly downstage so it reads as being in front of the board rather than
 * on it: a tilted desktop, two tapering sides, a base.
 */
export const Podium: React.FC<{ draw: number; fade: number }> = ({
  draw,
  fade,
}) => (
  <svg
    width={PLATE.width}
    height={PLATE.height}
    viewBox={`0 0 ${PLATE.width} ${PLATE.height}`}
    style={{ left: 0, position: "absolute", top: 0 }}
  >
    <ChalkDefs id="podium" scale={2.2} />
    <g opacity={1 - fade}>
      {/* the desktop, tilted toward her */}
      <ChalkStroke
        d="M 392 700 L 574 686 L 588 706 L 406 720 Z"
        progress={ramp(draw, [0, 0.4])}
        width={2.6}
        seed={2}
        filterId="podium"
      />
      {/* a slim column down to a plinth, not a taper — this is a lectern */}
      <ChalkStroke
        d="M 468 718 L 464 836"
        progress={ramp(draw, [0.36, 0.54])}
        width={2.4}
        seed={5}
        filterId="podium"
      />
      <ChalkStroke
        d="M 518 714 L 522 834"
        progress={ramp(draw, [0.48, 0.66])}
        width={2.4}
        seed={7}
        filterId="podium"
      />
      <ChalkStroke
        d="M 430 840 L 552 832 L 558 850 L 436 858 Z"
        progress={ramp(draw, [0.62, 0.8])}
        width={2.4}
        seed={9}
        filterId="podium"
      />
      {/* a sheet of paper left on it */}
      <ChalkStroke
        d="M 440 700 L 528 693"
        progress={ramp(draw, [0.78, 0.92])}
        width={1.6}
        opacity={0.44}
        seed={11}
        filterId="podium"
      />
      <ChalkStroke
        d="M 444 708 L 516 702"
        progress={ramp(draw, [0.86, 1])}
        width={1.6}
        opacity={0.36}
        seed={13}
        filterId="podium"
      />
    </g>
  </svg>
);
