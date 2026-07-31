import { existsSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

describe("Step 8 delivery readiness", () => {
  it("ships the required README contract and deterministic demo path", () => {
    const readme = readFileSync("README.md", "utf8");
    for (const heading of [
      "## Quickstart",
      "## Problem",
      "## How it works",
      "## Why AI/ML is core",
      "## Pedagogy",
      "## Using the classroom",
      "## Scope and limitations",
      "## License",
    ]) {
      expect(readme).toContain(heading);
    }
    const quickstart = readme
      .slice(readme.indexOf("## Quickstart"), readme.indexOf("## Problem"))
      .match(/^\d+\.\s/gm);
    expect(quickstart).toHaveLength(3);
    expect(readme).toContain("/?demo&test=e2e");
    expect(readme).not.toContain("public/demo.gif");
  });

  it("files submission copy, storyboard, and human-only protocol", () => {
    for (const path of [
      "docs/submission/devpost-copy.md",
      "docs/submission/video-storyboard.md",
      "docs/submission/readiness.md",
      "docs/acceptance-records/step-8/human-validation-protocol.md",
    ]) {
      expect(existsSync(path)).toBe(true);
      expect(readFileSync(path, "utf8").length).toBeGreaterThan(500);
    }
  });
});
