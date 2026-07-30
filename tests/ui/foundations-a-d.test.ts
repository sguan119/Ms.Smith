import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import {
  BOARD_WIDTH,
  COLUMN_GAP,
  COLUMN_WIDTH,
} from "@/lib/board/layout";

const read = (path: string) => readFileSync(resolve(path), "utf8");
const boardCss = read("lib/board/render/board.module.css");
const boardSource = read("lib/board/render/BoardSurface.tsx");
const elementSource = read("lib/board/render/BoardElements.tsx");
const benchCss = read(
  "lib/benches/quadratic-optimizer/quadratic-optimizer.module.css",
);
const benchSource = read(
  "lib/benches/quadratic-optimizer/QuadraticOptimizerBench.tsx",
);
const figureCss = read("lib/figures/figures.module.css");
const classroomCss = read("app/(classroom)/classroom.module.css");
const classroomSource = read("app/(classroom)/ClassroomBoard.tsx");
const globalsCss = read("app/globals.css");

describe("UI checklist A — design tokens", () => {
  it("UA1 carries every specified palette token in product CSS", () => {
    const productCss = [boardCss, benchCss, figureCss, classroomCss].join("\n");
    for (const token of [
      "#efece6",
      "#e7e3db",
      "#2b3832",
      "#7d5c37",
      "#1b1917",
      "#c25a1f",
      "#2f5d8a",
      "#1f7a63",
      "#6a4fa3",
      "#1d3243",
      "#c99a6e",
    ]) {
      expect(productCss).toContain(token);
    }
  });

  it("UA2/UA3 declares the complete font trio with immediate fallbacks", () => {
    expect(globalsCss.match(/font-display:\s*swap/g)).toHaveLength(7);
    for (const family of ["IBM Plex Serif", "IBM Plex Mono", "IBM Plex Sans"]) {
      expect(globalsCss).toContain(`font-family: "${family}"`);
    }
    expect(boardCss).toMatch(
      /\.card p\s*\{[^}]*font-family:\s*"IBM Plex Serif"/,
    );
    expect(boardCss).toMatch(
      /\.eyebrow\s*\{[^}]*font-family:\s*"IBM Plex Mono"/,
    );
    expect(classroomCss).toMatch(
      /\.classroom\s*\{[^}]*font-family:\s*"IBM Plex Sans"/,
    );
    expect(classroomSource).toContain("document.fonts.check");
    expect(classroomSource).toContain('data-testid="font-trio-check"');
  });

  it("UA4/UA5 keeps cards and metadata labels uniform", () => {
    expect(boardCss).toMatch(
      /\.card,\s*\.portalSlot\s*\{[^}]*border-radius:\s*10px/,
    );
    expect(boardCss).toMatch(
      /\.card\s*\{[^}]*background:\s*#ffffff;[^}]*box-shadow:\s*0 10px 22px/,
    );
    expect(boardCss).toMatch(
      /\.eyebrow\s*\{[^}]*font-size:\s*10px;[^}]*font-weight:\s*600;[^}]*letter-spacing:\s*0\.09em;[^}]*text-transform:\s*uppercase/,
    );
    expect(elementSource).toContain("Key point · {element.elementId}");
    expect(elementSource).toContain("Takeaway · {element.elementId}");
  });
});

describe("UI checklist B — chalkboard and layout", () => {
  it("UB1 renders the exact wood frame and dark-green textured surface", () => {
    expect(boardCss).toContain("#2b3832");
    expect(boardCss).toContain("border: 10px solid #7d5c37");
    expect(boardCss).toContain("border-bottom-width: 16px");
    expect(boardCss).toContain("inset 0 0 70px rgb(0 0 0 / 55%)");
    expect(boardCss.match(/radial-gradient/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it("UB2 uses two equal columns separated by the design gap", () => {
    expect(COLUMN_WIDTH).toBe(423);
    expect(COLUMN_GAP).toBe(18);
    expect(BOARD_WIDTH).toBe(864);
    expect(boardSource).toContain('placement.column === "left"');
    expect(boardSource).toContain("COLUMN_WIDTH + COLUMN_GAP");
  });

  it("UB3/UB4 keeps the header in bounds and excludes design annotations", () => {
    expect(classroomCss).toMatch(
      /\.classroom\s*\{[^}]*overflow:\s*hidden/,
    );
    expect(classroomCss).toMatch(
      /\.classroom h1\s*\{[^}]*font-size:\s*17px;[^}]*font-weight:\s*600/,
    );
    const productSource = [boardSource, elementSource, classroomCss].join("\n");
    for (const annotation of [
      "left column whitespace",
      "later elements never backfill",
      "next element doesn't fit",
      "auto board break R5.1",
      "expanded to stage",
      "the next element does not fit",
    ]) {
      expect(productSource).not.toContain(annotation);
    }
  });
});

describe("UI checklist C — thumbnail navigation", () => {
  it("UC1/UC2 has exactly one viewed style and de-emphasized history", () => {
    expect(boardSource).toContain(
      "className={viewed ? styles.activeThumbnail : \"\"}",
    );
    expect(boardSource).toContain("onClick={() => state.viewBoard(board.index)}");
    expect(boardSource).toContain("{active ? <b>Active board</b> : null}");
    expect(boardCss).toMatch(
      /\.thumbnailStrip button:not\(\.activeThumbnail\)\s*\{[^}]*opacity:\s*0\.78/,
    );
    expect(boardCss).toMatch(
      /\.thumbnailStrip \.activeThumbnail\s*\{[^}]*border-color:\s*#c25a1f;[^}]*box-shadow:/,
    );
  });

  it("UC3/UC4 exposes a dashed new-board affordance and real mini layout", () => {
    expect(boardSource).toContain('aria-label="New board placeholder"');
    expect(boardCss).toMatch(
      /\.newBoardPlaceholder\s*\{[^}]*border:\s*1px dashed/,
    );
    expect(boardSource).toContain("board.elements.map");
    expect(boardSource).toContain("placement.column === \"left\" ? 7 : 40");
    expect(boardSource).toContain("placement.top / BOARD_HEIGHT");
  });
});

describe("UI checklist D — board card types", () => {
  it("UD1/UD2 assigns figure blue and key-point green with role fonts", () => {
    expect(boardCss).toMatch(
      /\.figureCaption \.eyebrow\s*\{[^}]*color:\s*#2f5d8a/,
    );
    expect(figureCss).toContain(
      'font-family: "IBM Plex Mono", "Cascadia Mono", monospace',
    );
    expect(figureCss).toMatch(
      /\.figureCopy span\s*\{[^}]*color:\s*#8b857c/,
    );
    expect(boardCss).toMatch(
      /\.eyebrow\s*\{[^}]*color:\s*#1f7a63/,
    );
    expect(boardCss).toMatch(/\.note p\s*\{[^}]*font-size:\s*17px/);
  });

  it("UD3 gives quiz options explicit radio, selected, and status states", () => {
    expect(elementSource).toContain('className={styles.optionRadio}');
    expect(elementSource).toContain('"awaiting answer" : "answered"');
    expect(boardCss).toMatch(
      /\.options \.selectedOption\s*\{[^}]*background:\s*#eef6f2;[^}]*border-color:\s*#1f7a63/,
    );
    expect(boardCss).toMatch(
      /\.selectedOption \.optionRadio\s*\{[^}]*background:\s*#1f7a63/,
    );
  });

  it("UD4/UD5 gives takeaway and formula their specified typography", () => {
    expect(boardCss).toMatch(
      /\.takeaway\s*\{[^}]*background:\s*#1d3243/,
    );
    expect(boardCss).toMatch(
      /\.takeaway \.eyebrow\s*\{[^}]*color:\s*#c99a6e/,
    );
    expect(boardCss).toMatch(
      /\.takeaway p\s*\{[^}]*font-size:\s*19px/,
    );
    expect(boardCss).toMatch(
      /\.formulaMath\s*\{[^}]*font-family:\s*"IBM Plex Serif"[^}]*font-size:\s*26px/,
    );
    expect(boardCss).toMatch(
      /\.subtle\s*\{[^}]*color:\s*#8b857c;[^}]*font-family:\s*"IBM Plex Mono"/,
    );
  });

  it("UD6 renders a blue BENCH label and real preset selector", () => {
    expect(benchSource).toContain("Bench · quadratic-optimizer");
    expect(benchSource).toContain("{activePresetId}");
    expect(benchCss).toMatch(
      /\.header span\s*\{[^}]*color:\s*#2f5d8a/,
    );
    expect(benchCss).toMatch(
      /\.header select\s*\{[^}]*background:\s*#fdf1e7;[^}]*color:\s*#a04a1a/,
    );
  });

  it("UD7 reserves three stable visual challenge zones", () => {
    expect(elementSource).toContain('data-challenge-part="prediction"');
    expect(elementSource).toContain('data-challenge-part="task"');
    expect(elementSource).toContain('data-challenge-part="verdict"');
    expect(boardCss).toContain(
      "grid-template-rows: auto auto 76px",
    );
    expect(boardCss).toMatch(
      /\.challengeVerdict\s*\{[^}]*min-height:\s*76px/,
    );
  });
});
