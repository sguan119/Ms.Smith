import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const classroomSource = readFileSync(
  "app/(classroom)/ClassroomBoard.tsx",
  "utf8",
);
const homeSource = readFileSync("app/page.tsx", "utf8");
const classroomPageSource = readFileSync(
  "app/(classroom)/classroom/page.tsx",
  "utf8",
);
const stageManagerSource = readFileSync("lib/sm/stage-manager.ts", "utf8");

describe("Group O realtime acceptance safeguards", () => {
  it("defaults the scoped Realtime language control to English", () => {
    expect(classroomSource).toContain(
      'useState<RealtimeLanguage>("en")',
    );
    expect(classroomSource).toContain(
      'aria-label="Realtime voice and speech recognition language"',
    );
    expect(classroomSource).toContain(
      "actorRef.current.setLanguage(language)",
    );
  });

  it("reveals the demo bench after the first Actor opening finishes", () => {
    expect(classroomSource).toContain(
      "const demoVoiceOpeningInjectedRef = useRef(false);",
    );
    expect(classroomSource).toContain(
      "actorRef.current?.injectConclusion(DEMO_OPENING_LINE)",
    );
    expect(classroomSource).toContain(
      "manager.startDemoOpening();",
    );
    expect(classroomSource).toContain(
      "manager.completeDemoOpening();",
    );
    expect(classroomSource).toContain(
      'caption.text.trim() === DEMO_OPENING_LINE',
    );
  });

  it("makes the classroom route a hackathon demo by default", () => {
    expect(classroomSource).toContain('mode = "demo"');
    expect(classroomPageSource).toContain('mode="demo"');
    expect(stageManagerSource).toMatch(
      /DEMO_OPENING_LINE\s*=\s*[\s\S]*?hackathon demo/,
    );
    expect(homeSource).toContain(
      '<ClassroomBoard mode="demo" testTransport={testTransport} />',
    );
    expect(homeSource).not.toContain("ResettableClassroomBoard");
    expect(homeSource).not.toContain("params.reset");
  });
});
