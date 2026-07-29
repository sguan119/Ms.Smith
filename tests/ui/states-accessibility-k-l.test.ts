import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(path), "utf8");
const classroomCss = read("app/(classroom)/classroom.module.css");
const classroomSource = read("app/(classroom)/ClassroomBoard.tsx");
const boardCss = read("lib/board/render/board.module.css");
const benchCss = read(
  "lib/benches/quadratic-optimizer/quadratic-optimizer.module.css",
);
const benchSource = read(
  "lib/benches/quadratic-optimizer/QuadraticOptimizerBench.tsx",
);
const homeSource = read("app/HomeEntry.tsx");
const evidenceDir = resolve(
  "docs/acceptance-records/ui-states-accessibility",
);

type BaselineManifest = {
  designChangeNote: string;
  realtimeNetworkCalls: number;
  images: Array<{
    id: string;
    file: string;
    width: number;
    height: number;
    sha256: string;
  }>;
};

const manifest = JSON.parse(
  read("docs/acceptance-records/ui-states-accessibility/baseline-manifest.json"),
) as BaselineManifest;

function linearChannel(hex: string) {
  const value = Number.parseInt(hex, 16) / 255;
  return value <= 0.04045
    ? value / 12.92
    : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
  const value = hex.replace("#", "");
  return (
    0.2126 * linearChannel(value.slice(0, 2)) +
    0.7152 * linearChannel(value.slice(2, 4)) +
    0.0722 * linearChannel(value.slice(4, 6))
  );
}

function contrast(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort(
    (left, right) => right - left,
  );
  return (light + 0.05) / (dark + 0.05);
}

function jpegDimensions(buffer: Buffer) {
  expect(buffer.subarray(0, 2).toString("hex")).toBe("ffd8");
  let offset = 2;
  const sizeMarkers = new Set([
    0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce,
    0xcf,
  ]);
  while (offset + 8 < buffer.length) {
    expect(buffer[offset]).toBe(0xff);
    const marker = buffer[offset + 1];
    const segmentLength = buffer.readUInt16BE(offset + 2);
    if (sizeMarkers.has(marker)) {
      return {
        width: buffer.readUInt16BE(offset + 7),
        height: buffer.readUInt16BE(offset + 5),
      };
    }
    offset += 2 + segmentLength;
  }
  throw new Error("JPEG size marker not found");
}

describe("UI checklist K — global states and copy", () => {
  it("UK1 keeps empty/loading/degradation states visible and baselined", () => {
    expect(homeSource).toContain("Loading lesson pack…");
    expect(homeSource).toContain(
      "Loading the lesson pack and preparing the classroom…",
    );
    expect(homeSource).toContain("650");
    expect(classroomCss).not.toMatch(
      /\.fallbackNotice,[\s\S]*?bottom:\s*100%/,
    );
    expect(classroomCss).toMatch(
      /\.fallbackNotice,[\s\S]*?bottom:\s*166px;[\s\S]*?position:\s*fixed/,
    );
    const ids = new Set(manifest.images.map(({ id }) => id));
    for (const required of ["empty", "loading", "degradation"]) {
      expect(ids.has(required)).toBe(true);
    }
  });

  it("UK2 wraps long mixed copy without ellipsis or line clamps", () => {
    for (const selector of [
      ".studentTranscript p",
      ".caption p",
      ".verdictItems article p",
    ]) {
      const block = classroomCss.match(
        new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{[^}]*\\}`),
      )?.[0];
      expect(block).toContain("overflow-wrap: anywhere");
      expect(block).toContain("text-wrap: pretty");
      expect(block).not.toContain("text-overflow: ellipsis");
      expect(block).not.toContain("-webkit-line-clamp");
    }
    expect(boardCss).toMatch(
      /\.card p\s*\{[^}]*overflow-wrap:\s*anywhere;[^}]*text-wrap:\s*pretty/,
    );
    expect(boardCss).toMatch(
      /\.challengeVerdict p\s*\{[^}]*overflow-wrap:\s*anywhere/,
    );
    expect(boardCss).not.toMatch(
      /\.challengeVerdict p\s*\{[^}]*overflow:\s*auto/,
    );
  });

  it("UK3 assigns numerical values and units to IBM Plex Mono roles", () => {
    expect(benchCss).toMatch(
      /\.bench\s*\{[^}]*font-family:\s*"IBM Plex Mono"/,
    );
    for (const carrier of [
      "λ₁={state.lambda[0].toFixed(1)}",
      "λ₂={state.lambda[1].toFixed(1)}",
      "currentLoss.toFixed(2)",
      "{state.step} / {QUADRATIC_CONSTANTS.maxSimulationSteps}",
    ]) {
      expect(benchSource).toContain(carrier);
    }
    expect(classroomSource).toContain("formatVoiceTime");
    expect(classroomCss).toMatch(
      /\.voiceLive,[\s\S]*?font-family:\s*"IBM Plex Mono"/,
    );
  });
});

describe("UI checklist L — accessibility and visual regression", () => {
  it("UL1 keeps the specified body-text contrast pairs at 4.5:1 or above", () => {
    for (const [foreground, background] of [
      ["#1b1917", "#ffffff"],
      ["#ffffff", "#1d3243"],
      ["#a04a1a", "#efece6"],
      ["#ffffff", "#17352d"],
    ]) {
      expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
    }
    expect(classroomCss).toMatch(
      /\.verdictItems \.pendingVerdict > span\s*\{[^}]*color:\s*#a04a1a/,
    );
  });

  it("UL2 exposes replacement focus rings across classroom, board, and bench", () => {
    expect(classroomCss).toContain(
      ".classroom :is(button, input, select, [tabindex]):focus-visible",
    );
    expect(boardCss).toContain(
      ".boardShell :is(button, input, select, [tabindex]):focus-visible",
    );
    expect(benchCss).toContain(
      ".bench :is(button, input, select):focus-visible",
    );
    expect(classroomCss).not.toContain("outline: none");
    expect(classroomCss).toMatch(
      /\.composer input:focus-visible\s*\{[^}]*outline-color:\s*#c99a6e/,
    );
  });

  it("UL3 declares at least 24px hit areas for every primary control group", () => {
    expect(boardCss).toMatch(
      /\.options button,[\s\S]*?min-height:\s*30px/,
    );
    expect(boardCss).toMatch(
      /\.expandButton\s*\{[^}]*min-height:\s*28px;[^}]*min-width:\s*28px/,
    );
    expect(benchCss).toMatch(
      /\.actions button\s*\{[^}]*min-height:\s*24px/,
    );
    expect(classroomCss).toMatch(
      /\.typeInstead\s*\{[^}]*min-height:\s*32px/,
    );
  });

  it("UL4 locks at least eight committed JPEG baselines by dimensions and SHA-256", () => {
    expect(manifest.images.length).toBeGreaterThanOrEqual(8);
    expect(manifest.designChangeNote.length).toBeGreaterThan(80);
    expect(manifest.realtimeNetworkCalls).toBe(0);
    for (const image of manifest.images) {
      const buffer = readFileSync(resolve(evidenceDir, image.file));
      expect(jpegDimensions(buffer)).toEqual({
        width: image.width,
        height: image.height,
      });
      expect(createHash("sha256").update(buffer).digest("hex")).toBe(
        image.sha256,
      );
    }
  });

  it("UL5 retains desktop grid structure at the 1280×800 regression viewport", () => {
    expect(
      manifest.images.some(
        ({ id, width, height }) =>
          id === "default-board-1280" && width === 1280 && height === 800,
      ),
    ).toBe(true);
    expect(classroomCss).toMatch(
      /\.classroom\s*\{[^}]*grid-template-columns:\s*112px minmax\(0, 1fr\) 284px/,
    );
    expect(classroomCss).toContain("grid-template-rows: 68px minmax(0, 1fr) 166px");
    expect(classroomCss).toMatch(
      /\.boardColumn\s*\{[^}]*grid-row:\s*2/,
    );
    expect(classroomCss).toMatch(
      /\.conversation\s*\{[^}]*grid-row:\s*3/,
    );
  });

  it("UL6 supplies deterministic Firefox/WebKit-safe CSS fallbacks", () => {
    const productionCss = [classroomCss, boardCss, benchCss].join("\n");
    for (const riskyFeature of [
      ":has(",
      "grid-template-columns: subgrid",
      "color-mix(",
      "view-transition",
      "text-box:",
    ]) {
      expect(productionCss).not.toContain(riskyFeature);
    }
    expect(productionCss).not.toContain("-webkit-line-clamp");
    expect(productionCss).toContain("overflow-wrap: anywhere");
    expect(productionCss).toContain("text-wrap: pretty");
    expect(productionCss).toContain("filter: saturate(0.25)");
  });
});
