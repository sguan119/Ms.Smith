// Core `Audio`, not @remotion/media's: that one decodes through a shared-tab
// broadcast channel which throws "Invalid message" partway into a concurrent
// movie render. The props used here are identical on both.
import {
  AbsoluteFill,
  Audio,
  Sequence,
  staticFile,
  useVideoConfig,
} from "remotion";

import { Board } from "./Board";
import { BoardsField, Logo } from "./BoardsField";
import { cameraAt } from "./camera";
import { DEFAULT_OUTRO_FIGURE, type OutroFigure } from "./ChalkOutro";
import { Chrome } from "./Chrome";
import { CUES } from "./cues";
import { CursorLayer } from "./CursorLayer";
import { EyelidWipe, focusBlurAt } from "./EyelidWipe";
import { FeatureChip } from "./FeatureChip";
import { VOICED_BEATS } from "./narration";
import { OrbFlight } from "./OrbFlight";
import { MUSIC, SFX, SNORE, type SoundCue, WAKE_CALL } from "./sound";
import { Subtitles } from "./Subtitles";
import { TeacherFigure } from "./TeacherFigure";
import { PAPER, PLATE } from "./theme";
import { ToolBadge } from "./ToolBadge";
import { EASE_OUT, impulse, ramp, useSeconds } from "./timing";

// One room, one take. Everything on screen is a pure function of the clock, so
// any frame can be rendered on its own: the acts are not Sequences that reset,
// they are cue times in cues.ts read against the absolute second count.
//
//   Act 1  0:00  you wake up in a chalk classroom, and the teacher becomes an orb
//   Act 2  0:14  the product materialises around the board she was standing at
//   Act 3  0:22  she catches you up, filling the board card by card
//   Act 4  0:34  the bench: her canyon, her push, your blow-up, her rescue
//   Act 5  1:22  her last line, and the only camera move in the film
//   Act 6  1:32  the narrator — older Sam — says why, how, and where next

export type FilmProps = {
  /** The STEM attrition figure written on the board. Pending verification. */
  figure: OutroFigure;
  /** Dialogue captions. On by default: the film is watched in noisy rooms. */
  subtitles: boolean;
  /** Ambience, effects and score. Off until the files exist — see sound.ts. */
  sound: boolean;
};

export const FILM_DEFAULTS: FilmProps = {
  figure: DEFAULT_OUTRO_FIGURE,
  subtitles: true,
  sound: false,
};

/**
 * The dark room the classroom turns out to be standing in. It only has to do
 * real work for ten seconds — from the pull-back until the boards field lights
 * up — so it is a wall, a floor line, and the spill of light off the plate.
 */
const Room: React.FC<{ t: number }> = ({ t }) => {
  const out = ramp(t, CUES.pullBack, [0, 1]);
  return (
    <AbsoluteFill style={{ backgroundColor: "#05070a" }}>
      <div
        style={{
          background:
            "radial-gradient(64% 52% at 50% 46%, rgba(126, 142, 136, 0.22) 0%, rgba(8, 11, 13, 0) 74%)",
          inset: 0,
          position: "absolute",
        }}
      />
      {/* where the wall meets the floor, just visible in the spill */}
      <div
        style={{
          background:
            "linear-gradient(to bottom, rgba(9, 12, 14, 0) 0%, rgba(30, 25, 18, 0.5) 22%, rgba(14, 12, 9, 0.9) 100%)",
          bottom: 0,
          height: 264,
          left: 0,
          opacity: out,
          position: "absolute",
          width: "100%",
        }}
      />
      <div
        style={{
          background:
            "linear-gradient(to right, rgba(150, 140, 120, 0) 0%, rgba(150, 140, 120, 0.14) 34%, rgba(150, 140, 120, 0.14) 66%, rgba(150, 140, 120, 0) 100%)",
          bottom: 264,
          height: 1,
          left: 0,
          opacity: out,
          position: "absolute",
          width: "100%",
        }}
      />
    </AbsoluteFill>
  );
};

/** The plate's own paper background; it arrives with the rest of the chrome. */
const PlateBase: React.FC<{ t: number }> = ({ t }) => (
  <div
    style={{
      background: PAPER,
      boxShadow: "0 40px 120px rgba(0, 0, 0, 0.6)",
      height: PLATE.height,
      left: 0,
      opacity: ramp(t, CUES.chromeIn, [0, 1], { easing: EASE_OUT }),
      position: "absolute",
      top: 0,
      width: PLATE.width,
    }}
  />
);

/** The frame's one flinch, when your run leaves the plot. */
const BreakFlash: React.FC<{ t: number }> = ({ t }) => {
  const strength = impulse(t, CUES.breakFlash, 0.55);
  if (strength <= 0) return null;
  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(96% 96% at 50% 50%, rgba(194, 90, 31, 0) 52%, rgba(194, 90, 31, 0.5) 100%)",
        opacity: strength,
        zIndex: 75,
      }}
    />
  );
};

/** Fades are expressed in seconds from the cue's own start, not the film's. */
const audioVolume = (
  fps: number,
  { fadeIn = 0, fadeOut = 0, length, volume = 1 }: SoundCue,
) =>
  fadeIn === 0 && fadeOut === 0
    ? volume
    : (frame: number) => {
        const local = frame / fps;
        const rise = fadeIn > 0 ? Math.min(1, local / fadeIn) : 1;
        const fall =
          fadeOut > 0 && length !== undefined
            ? Math.min(1, Math.max(0, (length - local) / fadeOut))
            : 1;
        return volume * rise * fall;
      };

export const MsSmithFilmV2: React.FC<FilmProps> = ({
  figure,
  subtitles,
  sound,
}) => {
  const t = useSeconds();
  const { fps } = useVideoConfig();
  const camera = cameraAt(t);
  const blur = focusBlurAt(t);

  // The camera shakes once, on the blow-up, and never again.
  const jolt = impulse(t, CUES.breakFlash, 0.42);
  const shake = {
    x: Math.sin(t * 71) * jolt * 7,
    y: Math.cos(t * 63) * jolt * 5,
  };

  const dreaming = t < CUES.orbFlight[1] + 0.5;
  const fadeOut = ramp(t, CUES.fadeOut, [0, 1]);
  const classroomPresence = ramp(
    t,
    [CUES.fieldIn[0] + 1.4, CUES.fieldIn[1]],
    [1, 0.62],
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#05070a" }}>
      <Room t={t} />

      <AbsoluteFill
        style={{
          filter: blur > 0.05 ? `blur(${blur}px)` : undefined,
        }}
      >
        <div
          style={{
            height: PLATE.height,
            left: 0,
            position: "absolute",
            top: 0,
            transform: `translate(${camera.x + shake.x}px, ${camera.y + shake.y}px) scale(${camera.zoom})`,
            transformOrigin: "0 0",
            width: PLATE.width,
          }}
        >
          <BoardsField t={t} />
          {/* Once the field is up, the classroom stops being the subject and
              becomes one of the lit boards in it. */}
          <div style={{ opacity: classroomPresence }}>
            <PlateBase t={t} />
            <Chrome t={t} />
            <Board t={t} figure={figure} />
            {/* She is a person in the room, so she is simply there from the
                first frame — no draw-on. The eyes are shut until 2.4s anyway. */}
            {dreaming ? (
              <TeacherFigure
                t={t}
                dissolve={ramp(t, CUES.dissolve)}
                converge={ramp(t, CUES.converge)}
              />
            ) : null}
            <OrbFlight t={t} fps={fps} />
            <CursorLayer t={t} />
            <ToolBadge t={t} />
          </div>
        </div>
      </AbsoluteFill>

      {/* film furniture: outside the camera, so the pull-back leaves it alone */}
      <FeatureChip t={t} />
      {subtitles ? <Subtitles t={t} /> : null}
      <Logo t={t} />
      <BreakFlash t={t} />
      <EyelidWipe t={t} />

      {fadeOut > 0 ? (
        <AbsoluteFill
          style={{ backgroundColor: "#000000", opacity: fadeOut, zIndex: 90 }}
        />
      ) : null}

      {/* --- audio ------------------------------------------------------- */}

      {/* Sam, still asleep. Runs from the first frame, under the black. */}
      <Sequence name="snore" from={0}>
        <Audio src={staticFile(SNORE.file)} volume={SNORE.volume} />
      </Sequence>

      {/* Ms. Smith's first call, heard through sleep, crossfaded as the eyes open. */}
      <Sequence
        name="wake-call (muffled)"
        from={0}
        durationInFrames={Math.round(
          (WAKE_CALL.crossfadeAt + WAKE_CALL.crossfadeLength) * fps,
        )}
      >
        <Audio
          src={staticFile(WAKE_CALL.muffled)}
          volume={(frame) =>
            1 -
            Math.min(
              1,
              Math.max(
                0,
                (frame / fps - WAKE_CALL.crossfadeAt) /
                  WAKE_CALL.crossfadeLength,
              ),
            )
          }
        />
      </Sequence>
      <Sequence
        name="wake-call (clear)"
        from={Math.round(WAKE_CALL.crossfadeAt * fps)}
      >
        <Audio
          src={staticFile(WAKE_CALL.clean)}
          trimBefore={Math.round(WAKE_CALL.crossfadeAt * fps)}
          volume={(frame) =>
            Math.min(1, Math.max(0, frame / fps / WAKE_CALL.crossfadeLength))
          }
        />
      </Sequence>

      {VOICED_BEATS.filter((beat) => beat.id !== "wake-call").map((beat) => (
        <Sequence
          key={beat.id}
          name={beat.id}
          from={Math.round(beat.startSeconds * fps)}
          durationInFrames={Math.round(beat.durationSeconds * fps) + 2}
        >
          <Audio src={staticFile(beat.audio)} />
        </Sequence>
      ))}

      {sound
        ? [...SFX, MUSIC].map((cue) => (
            <Sequence
              key={cue.id}
              name={`sfx · ${cue.id}`}
              from={Math.round(cue.at * fps)}
              durationInFrames={
                cue.length === undefined
                  ? undefined
                  : Math.round(cue.length * fps)
              }
            >
              <Audio src={staticFile(cue.file)} volume={audioVolume(fps, cue)} />
            </Sequence>
          ))
        : null}
    </AbsoluteFill>
  );
};
