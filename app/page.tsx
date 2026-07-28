import { ClassroomBoard } from "./(classroom)/ClassroomBoard";
import classroomStyles from "./(classroom)/classroom.module.css";
import { HomeEntry } from "./HomeEntry";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const testTransport =
    process.env.NODE_ENV !== "production" && params.test === "e2e";
  if ("demo" in params) {
    return (
      <main className={classroomStyles.classroom}>
        <header>
          <div>
            <span>Concept Lab · Demo</span>
            <h1>Optimization Canyon</h1>
          </div>
          <p>
            {testTransport
              ? "Fake Actor · text-only acceptance · Realtime off"
              : "Live, validated classroom orchestration"}
          </p>
        </header>
        <ClassroomBoard mode="demo" testTransport={testTransport} />
      </main>
    );
  }
  return <HomeEntry testTransport={testTransport} />;
}
