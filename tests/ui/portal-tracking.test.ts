import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const source = readFileSync(
  resolve("lib/board/render/BoardElements.tsx"),
  "utf8",
);

describe("expandable board element portal tracking", () => {
  it("tracks delayed board and viewport transitions until the slot settles", () => {
    expect(source).toContain("followForLayoutTransition");
    expect(source).toContain("now - startedAt < 3200");
    expect(source).toContain(
      'board?.addEventListener("transitionend", onTransitionEnd)',
    );
    expect(source).toContain(
      'window.addEventListener("resize", followForLayoutTransition)',
    );
  });
});
