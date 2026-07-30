import { interpolate } from "remotion";

import { MONO, SANS, SERIF } from "../theme";
import type { Card } from "./cards";

// Card chrome mirrors .card / .takeaway / .formula in
// lib/board/render/board.module.css: white paper pinned to the chalkboard, one
// green eyebrow, serif body.
const CARD: React.CSSProperties = {
  border: "1px solid rgb(27 25 23 / 12%)",
  borderRadius: 10,
  boxShadow: "0 10px 22px rgb(0 0 0 / 42%)",
  boxSizing: "border-box",
  color: "#1b1917",
  height: "100%",
  padding: "16px 18px",
  width: "100%",
};

const EYEBROW: React.CSSProperties = {
  color: "#1f7a63",
  display: "block",
  fontFamily: MONO,
  fontSize: 10,
  fontWeight: 600,
  letterSpacing: "0.09em",
  textTransform: "uppercase",
};

const BODY: React.CSSProperties = {
  fontFamily: SERIF,
  fontSize: 17,
  lineHeight: 1.5,
  margin: "8px 0 0",
};

/** Contour lines plus the zigzag descent, drawn on after the card lands. */
const Canyon: React.FC<{ progress: number }> = ({ progress }) => {
  const trace = [
    [30, 18],
    [52, 90],
    [74, 22],
    [96, 86],
    [118, 28],
    [140, 82],
    [162, 32],
    [184, 78],
    [206, 36],
    [228, 74],
    [250, 40],
    [272, 70],
    [294, 44],
    [316, 64],
    [338, 50],
    [358, 58],
  ];

  return (
    <svg width="100%" height={108} viewBox="0 0 387 108">
      {[
        [178, 44],
        [138, 34],
        [98, 24],
        [58, 14],
        [24, 6],
      ].map(([rx, ry]) => (
        <ellipse
          key={rx}
          cx={193}
          cy={54}
          rx={rx}
          ry={ry}
          fill="none"
          stroke="#c3d0ca"
          strokeWidth={1}
        />
      ))}
      <path
        d={trace.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x} ${y}`).join(" ")}
        fill="none"
        pathLength={1}
        stroke="#c2543f"
        strokeDasharray={1}
        strokeDashoffset={1 - progress}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
      />
      <circle
        cx={trace[trace.length - 1][0]}
        cy={trace[trace.length - 1][1]}
        fill="#c2543f"
        opacity={interpolate(progress, [0.88, 1], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })}
        r={3.5}
      />
    </svg>
  );
};

export const BoardCard: React.FC<{ card: Card; frame: number }> = ({
  card,
  frame,
}) => {
  if (card.kind === "formula") {
    return (
      <div
        style={{
          ...CARD,
          alignItems: "center",
          backgroundColor: "#ffffff",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          textAlign: "center",
        }}
      >
        <span style={EYEBROW}>{card.label}</span>
        <div
          style={{
            fontFamily: SERIF,
            fontSize: 26,
            margin: "8px 0 2px",
          }}
        >
          {card.math}
        </div>
        <p style={{ ...BODY, color: "#66726c", fontSize: 13, margin: "4px 0 0" }}>
          {card.note}
        </p>
      </div>
    );
  }

  if (card.kind === "figure") {
    return (
      <div style={{ ...CARD, backgroundColor: "#ffffff" }}>
        <Canyon
          progress={interpolate(frame, [6, 46], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })}
        />
        <p style={{ ...BODY, color: "#66726c", fontSize: 13, margin: "6px 0 0" }}>
          {card.caption}
        </p>
      </div>
    );
  }

  if (card.kind === "challenge") {
    return (
      <div style={{ ...CARD, backgroundColor: "#ffffff" }}>
        <span style={EYEBROW}>predict first</span>
        <p style={{ ...BODY, fontSize: 18 }}>{card.stem}</p>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            marginTop: 12,
          }}
        >
          {card.options.map((option) => (
            <div
              key={option}
              style={{
                alignItems: "center",
                border: "1px solid rgb(27 25 23 / 14%)",
                borderRadius: 8,
                display: "flex",
                fontFamily: SANS,
                fontSize: 15,
                gap: 10,
                padding: "9px 11px",
              }}
            >
              <span
                style={{
                  border: "1.5px solid #1f7a63",
                  borderRadius: "50%",
                  height: 12,
                  width: 12,
                }}
              />
              {option}
            </div>
          ))}
        </div>
      </div>
    );
  }

  const takeaway = card.kind === "takeaway";
  return (
    <div
      style={{
        ...CARD,
        backgroundColor: takeaway ? "#1d3243" : "#ffffff",
        borderColor: takeaway ? "#1d3243" : "rgb(27 25 23 / 12%)",
        color: takeaway ? "#f2f5f8" : "#1b1917",
      }}
    >
      <span style={{ ...EYEBROW, color: takeaway ? "#c99a6e" : "#1f7a63" }}>
        {card.eyebrow}
      </span>
      <p style={{ ...BODY, fontSize: takeaway ? 19 : 17 }}>{card.text}</p>
    </div>
  );
};
