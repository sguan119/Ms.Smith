import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import {
  CLASSROOM_STAGE_HEIGHT,
  CLASSROOM_STAGE_WIDTH,
  fitClassroomStage,
} from "@/lib/ui/classroom-stage";
import {
  DESKTOP_BOARD_HORIZONTAL_EXTENT,
  fitBoardViewport,
} from "@/lib/board/render/viewport";

const classroomCss = readFileSync(
  resolve(process.cwd(), "app/(classroom)/classroom.module.css"),
  "utf8",
);

describe("fixed 16:10 classroom stage", () => {
  it.each([
    {
      viewport: [1280, 800] as const,
      expected: { width: 1280, height: 800, left: 0, top: 0 },
    },
    {
      viewport: [1440, 900] as const,
      expected: { width: 1440, height: 900, left: 0, top: 0 },
    },
    {
      viewport: [1920, 1080] as const,
      expected: { width: 1440, height: 900, left: 240, top: 90 },
    },
    {
      viewport: [2560, 1272] as const,
      expected: { width: 1440, height: 900, left: 560, top: 186 },
    },
  ])(
    "fits $viewport without enlarging or reflowing the logical stage",
    ({ viewport, expected }) => {
      expect(fitClassroomStage(viewport[0], viewport[1])).toMatchObject(expected);
    },
  );

  it("keeps the CSS stage at the same 1440×900 logical dimensions", () => {
    expect(CLASSROOM_STAGE_WIDTH).toBe(1440);
    expect(CLASSROOM_STAGE_HEIGHT).toBe(900);
    expect(classroomCss).toContain("calc(100vw / 1440px)");
    expect(classroomCss).toContain("calc(100vh / 900px)");
    expect(classroomCss).toMatch(/height:\s*900px/);
    expect(classroomCss).toMatch(/width:\s*1440px/);
    expect(classroomCss).toContain(
      "transform: translate(-50%, -50%) scale(var(--classroom-scale))",
    );
  });

  it("contains and centers the desktop board canvas in its frame", () => {
    const viewport = fitBoardViewport(1036, 736);
    expect(
      DESKTOP_BOARD_HORIZONTAL_EXTENT * viewport.scale,
    ).toBeLessThanOrEqual(1036);
    expect(615 * viewport.scale).toBeLessThanOrEqual(736);
    expect(viewport.offsetX).toBeCloseTo(
      (1036 - DESKTOP_BOARD_HORIZONTAL_EXTENT * viewport.scale) / 2,
      8,
    );
  });
});
