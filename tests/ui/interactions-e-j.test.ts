import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(path), "utf8");
const boardCss = read("lib/board/render/board.module.css");
const boardSource = read("lib/board/render/BoardElements.tsx");
const surfaceSource = read("lib/board/render/BoardSurface.tsx");
const benchCss = read(
  "lib/benches/quadratic-optimizer/quadratic-optimizer.module.css",
);
const benchSource = read(
  "lib/benches/quadratic-optimizer/QuadraticOptimizerBench.tsx",
);
const classroomCss = read("app/(classroom)/classroom.module.css");
const classroomSource = read("app/(classroom)/ClassroomBoard.tsx");

describe("UI checklist E — highlight state", () => {
  it("UE1/UE2 exposes one store-owned orange highlight and badge", () => {
    expect(boardCss).toMatch(
      /\.highlighted\s*\{[^}]*outline:\s*2px solid #c25a1f;[^}]*outline-offset:\s*2px;[^}]*0 0 6px/,
    );
    expect(boardCss).toMatch(
      /\.highlightBadge\s*\{[^}]*background:\s*#c25a1f;[^}]*color:\s*white;[^}]*font-size:\s*9px/,
    );
    expect(boardSource).toContain(">highlighting</span>");
    expect(surfaceSource).toContain(
      "board.index === state.activeBoardIndex",
    );
    expect(surfaceSource).toContain("? state.highlight");
  });
});

describe("UI checklist F — bench controls and readouts", () => {
  it("UF1–UF3 gives eta a threshold, proper buttons, and danger values", () => {
    expect(benchSource).toContain(
      'aria-label="2 over lambda max stability threshold"',
    );
    expect(benchCss).toMatch(
      /\.thresholdTick\s*\{[^}]*background:\s*#c25a1f;[^}]*width:\s*2px/,
    );
    expect(benchCss).toContain('input[type="range"]::-webkit-slider-thumb');
    expect(benchSource).toContain('"▶ run"');
    expect(benchSource).toContain('className={styles.secondaryButton}');
    expect(benchSource).toContain('data-danger={currentMultipliers[0] < 0}');
    expect(benchCss).toContain(".dangerValue");
  });

  it("UF4–UF6 carries the trajectory, sparkline, and expanded footer tokens", () => {
    for (const token of ["#faf8f4", "#2f5d8a", "#c25a1f"]) {
      expect([benchCss, benchSource].join("\n")).toContain(token);
    }
    expect(benchSource).toContain('data-part="loss-sparkline"');
    expect(benchSource).toContain('aria-label="Loss history sparkline"');
    expect(benchSource).toContain('data-control="eta"');
    expect(benchSource).toContain('data-control="beta"');
    expect(benchCss).toContain(".header select");
    expect(benchCss).toContain("--range-color: #2f5d8a !important");
  });
});

describe("UI checklist G — expanded stage", () => {
  it("UG1–UG4 keeps scrim, slot, stage header, and caption in order", () => {
    expect(surfaceSource).toContain("data-stage-expanded");
    expect(boardCss).toMatch(
      /\.stageShade\s*\{[^}]*background:\s*rgb\(27 25 23 \/ 42%\)/,
    );
    expect(boardCss).toContain("filter: saturate(0.25)");
    expect(boardCss).toMatch(
      /\.portalSlotExpanded\s*\{[^}]*background:\s*rgb\(253 241 231 \/ 12%\);[^}]*border:\s*2px dashed #c25a1f/,
    );
    expect(boardSource).toContain("ESC to collapse");
    expect(boardSource).toContain("⤡ collapse");
    expect(boardCss).toMatch(/\.portalExpanded\s*\{[^}]*border-radius:\s*14px/);
    expect(boardCss).toMatch(/\.portalExpanded\s*\{[^}]*z-index:\s*70/);
    expect(classroomCss).toMatch(/\.conversation\s*\{[^}]*z-index:\s*80/);
  });
});

describe("UI checklist H — fake voice and captions", () => {
  it("UH1–UH3/UH5 renders timer, waveform, teacher chip, and honest fallback", () => {
    expect(classroomSource).toContain("voice live · {formatVoiceTime}");
    expect(classroomSource).toContain('aria-label="Voice waveform"');
    expect(classroomSource).toContain("student · transcript");
    expect(classroomSource).toContain("⌨ type instead");
    expect(classroomSource).toContain("<span>Ms.Smith</span>");
    expect(classroomSource).toContain("text only · same class state");
    expect(classroomCss).toMatch(
      /\.voiceLive,\s*\.degradedPill\s*\{[^}]*background:\s*#fdf1e7;[^}]*border:\s*1px solid #c25a1f/,
    );
    expect(classroomCss).toContain('@keyframes waveform');
    expect(classroomCss).toMatch(
      /\.caption span\s*\{[^}]*background:\s*#2f5d8a;[^}]*color:\s*white/,
    );
  });
});

describe("UI checklist I — drawer and verdict rail", () => {
  it("keeps portal benches aligned with their measured board slots", () => {
    expect(boardSource).toMatch(
      /slotRef\.current\.closest<HTMLElement>\(\s*"\[data-classroom-layout\]",?\s*\)/,
    );
    expect(boardSource).toContain(
      "data-classroom-layout={classroomLayout}",
    );
    expect(boardSource).toMatch(
      /width:\s*slotRect\.width,[\s\S]*?height:\s*slotRect\.height,/,
    );
    expect(boardCss).not.toContain("267.71875px !important");
    expect(boardCss).not.toContain("461px !important");
  });

  it("UI1/UI2 renders the recipe sections and challenge attempt contract", () => {
    for (const heading of [
      "diagnosed misconception",
      "counterexample",
      "selection rationale",
    ]) {
      expect(classroomSource).toContain(`<h3>${heading}</h3>`);
    }
    expect(boardSource).toContain("{challengeId}");
    expect(boardSource).toContain("attempts left");
    expect(boardCss).toContain(".attemptUsed");
  });

  it("UI3–UI5 provides all rail states, mono stats, and overlay drawer", () => {
    expect(classroomSource).toContain('aria-label="Verdict rail"');
    expect(classroomSource).toContain("PROVEN WRONG");
    expect(classroomSource).toContain("pending");
    expect(classroomSource).toContain("elements on board");
    expect(classroomSource).toContain("<dd>saved</dd>");
    expect(classroomCss).toMatch(
      /\.verdictItems \.provenWrong\s*\{[^}]*background:\s*#17352d;[^}]*color:\s*#ffffff/,
    );
    expect(classroomCss).toMatch(
      /\.verdictItems \.pendingVerdict\s*\{[^}]*border:\s*1px dashed #c25a1f/,
    );
    expect(classroomCss).toMatch(/\.drawerBackdrop\s*\{[^}]*z-index:\s*100/);
    expect(classroomCss).toMatch(
      /\.drawerBackdrop\s*\{[^}]*height:\s*100%;[^}]*position:\s*absolute/,
    );
    expect(classroomSource).not.toContain("createPortal");
    expect(classroomSource).not.toContain("document.body");
  });
});

describe("UI checklist J — beat progress removed", () => {
  it("replaces the retired beat progress bar with a headphone reminder", () => {
    expect(classroomSource).not.toContain('aria-label="Beat progress"');
    expect(classroomSource).not.toContain("data-beat-state");
    expect(classroomCss).not.toContain(".beatProgress");
    expect(classroomSource).toContain(
      "Wear headphones in voice mode, or Ms.Smith will hear an echo.",
    );
    expect(classroomCss).toMatch(
      /\.voiceReminder\s*\{[^}]*left:\s*140px;[^}]*position:\s*fixed;[^}]*top:\s*58px/,
    );
  });
});
