import { ClassroomBoard } from "../ClassroomBoard";
import styles from "../classroom.module.css";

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
  return (
    <main className={styles.classroom}>
      <header>
        <div>
          <span>ARC C · 条件数</span>
          <h1>训练为什么在峡谷里打转</h1>
        </div>
        <p>板 4 · 永不擦除</p>
      </header>
      <ClassroomBoard
        liveDirectorTest={liveDirectorTest}
        mode="normal"
        testTransport={testTransport}
      />
    </main>
  );
}
