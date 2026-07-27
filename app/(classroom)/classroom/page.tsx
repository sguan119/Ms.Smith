import { ClassroomBoard } from "../ClassroomBoard";
import styles from "../classroom.module.css";

export default function ClassroomPage() {
  return (
    <main className={styles.classroom}>
      <header>
        <div>
          <span>Concept Lab</span>
          <h1>Optimization Canyon</h1>
        </div>
        <p>Append-only classroom board</p>
      </header>
      <ClassroomBoard />
    </main>
  );
}
