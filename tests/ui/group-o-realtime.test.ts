import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const classroomSource = readFileSync(
  "app/(classroom)/ClassroomBoard.tsx",
  "utf8",
);
const homeSource = readFileSync("app/page.tsx", "utf8");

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

  it("replays the already-recorded demo opening after the first real voice connection", () => {
    expect(classroomSource).toContain(
      "const demoVoiceOpeningInjectedRef = useRef(false);",
    );
    expect(classroomSource).toContain(
      "manager.getSnapshot().demoOpeningDelivered",
    );
    expect(classroomSource).toContain(
      "actorRef.current?.injectConclusion(DEMO_OPENING_LINE)",
    );
  });

  it("starts the demo directly without a persistence reset wrapper", () => {
    expect(homeSource).toContain(
      '<ClassroomBoard mode="demo" testTransport={testTransport} />',
    );
    expect(homeSource).not.toContain("ResettableClassroomBoard");
    expect(homeSource).not.toContain("params.reset");
  });
});
