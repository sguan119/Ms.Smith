"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import styles from "./home.module.css";

export function HomeEntry({ testTransport = false }: { testTransport?: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const enter = () => {
    if (loading) return;
    setLoading(true);
    // Keep the loading state visible long enough to be honest and perceivable,
    // while the next route and lesson assets are warmed.
    window.setTimeout(
      () => router.push(testTransport ? "/classroom?test=e2e" : "/classroom"),
      650,
    );
  };

  return (
    <main className={styles.home} aria-label="Concept Lab">
      <section className={styles.hero}>
        <span>Concept Lab</span>
        <h1>Gradient descent finally has a lab session.</h1>
        <p>
          Predict first, run the experiment, then rebuild the idea from
          evidence when the bench proves you wrong.
        </p>
      </section>
      <section className={styles.guidance} aria-labelledby="single-course">
        <div className={styles.courseArt} aria-hidden="true">
          <i />
          <b>η</b>
        </div>
        <div>
          <span>One guided lesson · 20 min</span>
          <h2 id="single-course">Optimization Canyon</h2>
          <p>
            Explore why a learning rate that works on one loss surface can
            zigzag, stall, or diverge on another.
          </p>
          <button disabled={loading} onClick={enter} type="button">
            {loading ? (
              <>
                <i className={styles.spinner} aria-hidden="true" />
                Loading lesson pack…
              </>
            ) : (
              "Enter the learning-rate lab"
            )}
          </button>
          <div aria-live="polite" className={styles.loadingRegion} role="status">
            {loading ? "Loading the lesson pack and preparing the classroom…" : ""}
          </div>
        </div>
      </section>
    </main>
  );
}
