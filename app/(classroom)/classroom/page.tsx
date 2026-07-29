import { ClassroomBoard } from "../ClassroomBoard";
import styles from "../classroom.module.css";
import type { FakeActorConnectFailure } from "@/lib/actor/fake-session";

export default async function ClassroomPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const testTransport =
    process.env.NODE_ENV !== "production" && params.test === "e2e";
  const liveDirectorTest =
    testTransport && params.director === "live";
  const fakeActorConnectFailure: FakeActorConnectFailure | undefined =
    testTransport && params.fallback === "rt-secret"
      ? "rt-secret"
      : testTransport && params.fallback === "microphone-permission"
        ? "microphone-permission"
        : undefined;
  return (
    <main className={styles.classroom}>
      <header>
        <div>
          <h1>Condition Number Is Not an Abstract Score</h1>
          <span>ARC C · WHY TRAINING CIRCLES AROUND IN A CANYON</span>
        </div>
        <p>VOICE READY · TEXT AVAILABLE</p>
      </header>
      <ClassroomBoard
        fakeActorConnectFailure={fakeActorConnectFailure}
        liveDirectorTest={liveDirectorTest}
        mode="normal"
        testTransport={testTransport}
      />
    </main>
  );
}
