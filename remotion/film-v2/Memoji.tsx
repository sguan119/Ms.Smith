import { YOU_COLOR } from "./theme";
import { hash01 } from "./timing";

// Your self-view, video-call style. Deliberately a flat illustrated head rather
// than a photograph: the film's fiction is that you are the student, and a
// stylised avatar lets any viewer be him.

export const MemojiHead: React.FC<{
  size: number;
  /** 0–1 speech energy; nods the head very slightly while you talk. */
  level?: number;
  t?: number;
}> = ({ size, level = 0, t = 0 }) => {
  const nod = Math.sin(t * 5.2) * level * 2.2;
  const blink =
    hash01(Math.floor(t * 1.6)) > 0.93 ? 0.16 : 1; // an occasional blink
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{ display: "block" }}
    >
      <g transform={`translate(0 ${nod})`}>
        {/* shoulders */}
        <path
          d="M 14 100 C 18 78 34 70 50 70 C 66 70 82 78 86 100 Z"
          fill="#3f5f7a"
        />
        <path d="M 40 70 L 60 70 L 58 78 L 42 78 Z" fill="#e9b98f" />
        {/* head */}
        <ellipse cx={50} cy={44} rx={23} ry={26} fill="#f0c39a" />
        {/* hair */}
        <path
          d="M 26 40 C 26 20 40 14 50 14 C 62 14 74 21 74 41 C 70 30 60 26 50 27 C 39 27 30 31 26 40 Z"
          fill="#3b2d24"
        />
        {/* ears */}
        <ellipse cx={27} cy={46} rx={3.4} ry={5} fill="#e5b189" />
        <ellipse cx={73} cy={46} rx={3.4} ry={5} fill="#e5b189" />
        {/* eyes */}
        <g fill="#2b2320">
          <ellipse cx={41} cy={45} rx={2.6} ry={3.2 * blink} />
          <ellipse cx={59} cy={45} rx={2.6} ry={3.2 * blink} />
        </g>
        {/* brows and mouth; the mouth opens with your voice */}
        <g stroke="#3b2d24" strokeWidth={1.6} strokeLinecap="round" fill="none">
          <path d="M 37 38 C 39 36.4 43 36.4 45 38" />
          <path d="M 55 38 C 57 36.4 61 36.4 63 38" />
        </g>
        <ellipse
          cx={50}
          cy={57}
          rx={4.6 + level * 1.6}
          ry={1.4 + level * 3.4}
          fill="#a95c4a"
        />
      </g>
    </svg>
  );
};

/** The framed self-view window that pops into the conversation strip. */
export const MemojiWindow: React.FC<{
  width: number;
  height: number;
  level?: number;
  t?: number;
}> = ({ width, height, level = 0, t = 0 }) => (
  <div
    style={{
      background: "#24405a",
      border: `1.5px solid ${level > 0.06 ? YOU_COLOR : "rgba(242, 245, 248, 0.22)"}`,
      borderRadius: 10,
      boxShadow: level > 0.06 ? `0 0 0 3px rgba(194, 90, 31, 0.22)` : undefined,
      height,
      overflow: "hidden",
      position: "relative",
      width,
    }}
  >
    <div
      style={{
        left: "50%",
        position: "absolute",
        top: 6,
        transform: "translateX(-50%)",
      }}
    >
      <MemojiHead size={height * 1.05} level={level} t={t} />
    </div>
    <span
      style={{
        background: "rgba(13, 24, 34, 0.72)",
        borderRadius: 4,
        bottom: 5,
        color: "#e7ecef",
        fontFamily: '"IBM Plex Mono", monospace',
        fontSize: 9,
        left: 6,
        letterSpacing: "0.08em",
        padding: "2px 5px",
        position: "absolute",
      }}
    >
      you
    </span>
  </div>
);
