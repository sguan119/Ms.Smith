import { ChalkDefs, ChalkStroke, ChalkWriting } from "./chalk";
import { CUES } from "./cues";
import { BOARD_HEIGHT, BOARD_WIDTH, CHALK, MONO } from "./theme";
import { EASE_OUT, ramp } from "./timing";

// Act 6 happens on the board the film just wiped clean: the narrator writes the
// why, then sketches what you actually watched. Everything is chalk, drawn on,
// so the last thirty seconds still belong to the same room.

export type OutroFigure = {
  /** The STEM attrition figure. Pending verification, so it is a prop. */
  value: string;
  /** Footnote under it. Replace with the real citation once confirmed. */
  note: string;
};

export const DEFAULT_OUTRO_FIGURE: OutroFigure = {
  value: "≈50%",
  note: "* figure pending verification",
};

const Box: React.FC<{
  x: number;
  y: number;
  width: number;
  height: number;
  progress: number;
  seed: number;
}> = ({ x, y, width, height, progress, seed }) => (
  <ChalkStroke
    d={`M ${x} ${y} L ${x + width} ${y} L ${x + width} ${y + height} L ${x} ${y + height} Z`}
    progress={progress}
    width={2.2}
    seed={seed}
    filterId="outro"
  />
);

const Arrow: React.FC<{
  from: [number, number];
  to: [number, number];
  progress: number;
  seed: number;
}> = ({ from, to, progress, seed }) => {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const head = 9;
  return (
    <>
      <ChalkStroke
        d={`M ${from[0]} ${from[1]} L ${to[0]} ${to[1]}`}
        progress={progress}
        width={2}
        seed={seed}
        filterId="outro"
      />
      <ChalkStroke
        d={`M ${to[0] - head * Math.cos(angle - 0.42)} ${to[1] - head * Math.sin(angle - 0.42)} L ${to[0]} ${to[1]} L ${to[0] - head * Math.cos(angle + 0.42)} ${to[1] - head * Math.sin(angle + 0.42)}`}
        progress={ramp(progress, [0.7, 1])}
        width={2}
        seed={seed + 1}
        filterId="outro"
      />
    </>
  );
};

export const ChalkOutro: React.FC<{
  t: number;
  figure?: OutroFigure;
}> = ({ t, figure = DEFAULT_OUTRO_FIGURE }) => {
  const why = ramp(t, CUES.whyWrite, [0, 1], { easing: EASE_OUT });
  const how = ramp(t, CUES.howSketch, [0, 1], { easing: EASE_OUT });
  const dim = ramp(t, CUES.whyDim, [1, 0.42]);
  if (why <= 0) return null;

  return (
    <svg
      width={BOARD_WIDTH}
      height={BOARD_HEIGHT}
      viewBox={`0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}`}
      style={{ left: 0, position: "absolute", top: 0 }}
    >
      <ChalkDefs id="outro" scale={2.1} />

      <g opacity={dim}>
        <ChalkWriting
          id="why-figure"
          lines={[figure.value]}
          progress={ramp(t, [CUES.whyFigure, CUES.whyFigure + 1.1])}
          x={58}
          y={178}
          fontSize={104}
          weight={600}
          tilt={0.35}
          filterId="outro"
        />
        <ChalkWriting
          id="why-headline"
          lines={["of STEM students", "walk away early."]}
          progress={ramp(t, [CUES.whyWrite[0], CUES.whyFigure - 0.2])}
          x={396}
          y={130}
          fontSize={44}
          filterId="outro"
        />
        <ChalkWriting
          id="why-sub"
          lines={["Not because they aren't smart —", "because nothing stopped for them."]}
          progress={ramp(t, [CUES.whyFigure + 0.8, CUES.whyWrite[1]])}
          x={58}
          y={252}
          fontSize={34}
          opacity={0.72}
          filterId="outro"
        />
        <text
          x={58}
          y={340}
          fill={CHALK}
          fontFamily={MONO}
          fontSize={14}
          opacity={0.4 * ramp(t, [CUES.whyFootnote, CUES.whyFootnote + 0.6])}
        >
          {figure.note}
        </text>
      </g>

      {how > 0 ? (
        <g>
          {/* orb → tools → board / bench, the film in one line of chalk */}
          <ChalkStroke
            d="M 138 470 m -36 0 a 36 36 0 1 0 72 0 a 36 36 0 1 0 -72 0"
            progress={ramp(how, [0, 0.14])}
            width={2.6}
            seed={21}
            filterId="outro"
          />
          <ChalkWriting
            id="how-orb"
            lines={["orb"]}
            progress={ramp(how, [0.12, 0.2])}
            x={116}
            y={478}
            fontSize={22}
            opacity={0.8}
            filterId="outro"
          />
          <Arrow from={[180, 470]} to={[268, 470]} progress={ramp(how, [0.2, 0.34])} seed={23} />
          <Box x={272} y={438} width={196} height={64} progress={ramp(how, [0.32, 0.5])} seed={25} />
          <ChalkWriting
            id="how-tools"
            lines={["semantic tools"]}
            progress={ramp(how, [0.46, 0.58])}
            x={290}
            y={478}
            fontSize={26}
            filterId="outro"
          />
          <Arrow from={[472, 458]} to={[560, 424]} progress={ramp(how, [0.56, 0.68])} seed={27} />
          <Arrow from={[472, 484]} to={[560, 520]} progress={ramp(how, [0.6, 0.72])} seed={29} />
          <Box x={564} y={396} width={148} height={54} progress={ramp(how, [0.68, 0.8])} seed={31} />
          <Box x={564} y={494} width={148} height={54} progress={ramp(how, [0.72, 0.84])} seed={33} />
          <ChalkWriting
            id="how-board"
            lines={["board"]}
            progress={ramp(how, [0.8, 0.88])}
            x={584}
            y={430}
            fontSize={24}
            filterId="outro"
          />
          <ChalkWriting
            id="how-bench"
            lines={["bench"]}
            progress={ramp(how, [0.84, 0.92])}
            x={584}
            y={528}
            fontSize={24}
            filterId="outro"
          />
          <text
            x={110}
            y={574}
            fill={CHALK}
            fontFamily={MONO}
            fontSize={14}
            opacity={0.42 * ramp(how, [0.9, 1])}
          >
            board_add · expand · bench_set_state · bench_preset · bench_read
          </text>
        </g>
      ) : null}
    </svg>
  );
};
