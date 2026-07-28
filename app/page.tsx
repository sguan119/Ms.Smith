import { ClassroomBoard } from "./(classroom)/ClassroomBoard";
import classroomStyles from "./(classroom)/classroom.module.css";
import { HomeEntry } from "./HomeEntry";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  if ("demo" in params) {
    return (
      <main className={classroomStyles.classroom}>
        <header>
          <div>
            <span>Concept Lab · Demo</span>
            <h1>Optimization Canyon</h1>
          </div>
          <p>Live, validated classroom orchestration</p>
        </header>
        <ClassroomBoard mode="demo" />
      </main>
    );
  }
  return <HomeEntry />;
}
