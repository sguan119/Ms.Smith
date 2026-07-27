"use client";

import {
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import lessonPackJson from "@/content/lessons/ml-optimization.lesson-pack.json";
import {
  ActorSession,
  type ActorConnectionState,
  type CaptionUpdate,
} from "@/lib/actor/session";
import type { Bench, BenchEvent } from "@/lib/benches/contract";
import { buildBoardCatalog } from "@/lib/board/catalog";
import { BoardSurface } from "@/lib/board/render";
import { boardSnapshot, createBoardStore } from "@/lib/board/store";
import {
  directorResponseSchema,
} from "@/lib/director/types";
import { lessonPackSchema } from "@/lib/lesson/types";
import {
  CLASS_SNAPSHOT_KEY,
  createThrottledPersistence,
  parseClassSnapshot,
  type ClassSnapshot,
} from "@/lib/sm/persistence";
import {
  StageManager,
  type DirectorClient,
} from "@/lib/sm/stage-manager";

import styles from "./classroom.module.css";

const pack = lessonPackSchema.parse(lessonPackJson);

const callDirector: DirectorClient = async (request) => {
  const response = await fetch("/api/director", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
  const text = await response.text();
  let payload: unknown;
  try {
    payload = JSON.parse(text) as unknown;
  } catch {
    throw new Error(
      response.ok
        ? "Director returned an invalid response"
        : `Director route failed with HTTP ${response.status}`,
    );
  }
  if (!response.ok) {
    const detail =
      typeof payload === "object" &&
      payload !== null &&
      "error" in payload &&
      typeof payload.error === "string"
        ? payload.error
        : `HTTP ${response.status}`;
    throw new Error(detail);
  }
  return directorResponseSchema.parse(payload);
};

export function ClassroomBoard() {
  const [restored, setRestored] = useState<ClassSnapshot | null | undefined>(
    undefined,
  );
  useEffect(() => {
    setRestored(
      parseClassSnapshot(window.localStorage.getItem(CLASS_SNAPSHOT_KEY)),
    );
  }, []);
  if (restored === undefined) {
    return (
      <section className={styles.restoreShell} aria-live="polite">
        Restoring your class…
      </section>
    );
  }
  return <ClassroomSession restored={restored} />;
}

function ClassroomSession({ restored }: { restored: ClassSnapshot | null }) {
  const catalog = useMemo(() => buildBoardCatalog(pack), []);
  const store = useMemo(
    () => createBoardStore(catalog, restored?.board),
    [catalog, restored],
  );
  const actorRef = useRef<ActorSession | null>(null);
  const manager = useMemo(
    () =>
      new StageManager({
        pack,
        catalog,
        boardStore: store,
        callDirector,
        restored: restored?.stageManager,
        injectConclusion: (text) => actorRef.current?.injectConclusion(text),
      }),
    [catalog, restored, store],
  );
  const [, setRevision] = useState(0);
  const [draft, setDraft] = useState("");
  const [recipeOpen, setRecipeOpen] = useState(false);
  const [voiceState, setVoiceState] =
    useState<ActorConnectionState>("idle");
  const [liveCaption, setLiveCaption] = useState<CaptionUpdate | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(
    () => manager.subscribe(() => setRevision((value) => value + 1)),
    [manager],
  );

  useEffect(() => {
    const actor = new ActorSession({
      brief: pack.brief,
      callbacks: {
        onStateChange: (next) => setVoiceState(next),
        onCaption: (caption) => {
          setLiveCaption(caption);
          if (caption.final && caption.speaker === "actor") {
            manager.recordActorTranscript(caption.text);
          }
        },
        onStudentTranscript: (text) => manager.submitVoiceTranscript(text),
        onActorTool: async (name, arguments_) => {
          const result = manager.executeTool(name, arguments_, "actor");
          return {
            ok: result.ok,
            ...(result.output ? { output: result.output } : {}),
            ...(!result.ok ? { error: "Stage Manager rejected the call" } : {}),
          };
        },
        onRemoteStream: (stream) => {
          if (audioRef.current) {
            audioRef.current.srcObject = stream;
            void audioRef.current.play().catch(() => undefined);
          }
        },
        onFallback: (reason) => manager.degradeToText(reason),
      },
    });
    actorRef.current = actor;
    return () => {
      actorRef.current = null;
      actor.close();
    };
  }, [manager]);

  useEffect(() => {
    const persistence = createThrottledPersistence((serialized) =>
      window.localStorage.setItem(CLASS_SNAPSHOT_KEY, serialized),
    );
    const schedule = () =>
      persistence.schedule({
        version: 1,
        board: boardSnapshot(store.getState()),
        stageManager: manager.getSnapshot(),
      });
    const unsubscribeBoard = store.subscribe(schedule);
    const unsubscribeManager = manager.subscribe(schedule);
    schedule();
    return () => {
      unsubscribeBoard();
      unsubscribeManager();
      persistence.dispose();
    };
  }, [manager, store]);

  useEffect(() => {
    (
      window as typeof window & {
        __conceptLab?: {
          board: typeof store;
          manager: StageManager;
          snapshot: () => ReturnType<StageManager["getSnapshot"]>;
        };
      }
    ).__conceptLab = {
      board: store,
      manager,
      snapshot: () => manager.getSnapshot(),
    };
  }, [manager, store]);

  const onBenchReady = useCallback(
    (benchId: string, bench: Bench) => manager.registerBench(benchId, bench),
    [manager],
  );
  const onBenchEvent = useCallback(
    (benchId: string, event: BenchEvent) => {
      if (event.type === "run" || event.type === "reset" || event.type === "preset") {
        manager.addSemanticEvent({
          type: event.type,
          message:
            event.type === "preset"
              ? `${benchId} applied ${event.presetId}`
              : `${benchId} ${event.type}`,
          timestamp: Date.now(),
        });
      }
    },
    [manager],
  );
  const onBenchSemanticEvent = useCallback(
    (
      benchId: string,
      event: { type: string; message: string; data?: unknown },
    ) => {
      const semanticEvent = {
        type: event.type,
        message: event.message,
        timestamp: Date.now(),
        data: JSON.parse(
          JSON.stringify({ benchId, summary: event.data ?? null }),
        ) as never,
      };
      manager.addSemanticEvent(semanticEvent);
      void manager.handleTrigger({
        type: "semantic-event",
        event: semanticEvent,
      });
    },
    [manager],
  );

  const state = manager.getSnapshot();
  const latestCaption = [...state.conversation]
    .reverse()
    .find((entry) => entry.role === "director" || entry.role === "actor");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const text = draft;
    setDraft("");
    actorRef.current?.sendKeyboardText(text);
    await manager.submitText(text);
  };

  const connectVoice = async () => {
    const connected = await actorRef.current?.connect();
    if (connected) manager.setChannel("voice");
  };

  return (
    <section className={styles.classShell}>
      <div className={styles.boardColumn}>
        <BoardSurface
          catalog={catalog}
          store={store}
          onBenchEvent={onBenchEvent}
          onBenchReady={onBenchReady}
          onBenchSemanticEvent={onBenchSemanticEvent}
          onChallengePrediction={(challengeId, optionIndex) =>
            manager.recordChallengePrediction(challengeId, optionIndex)
          }
          onChallengeVerdict={(challengeId) => {
            const verdict = manager.evaluateChallenge(challengeId);
            if (verdict) {
              void manager.handleTrigger({
                type: "challenge-verdict",
                challengeId,
                verdict,
              });
            }
          }}
        />
      </div>

      <aside className={styles.conversation} aria-label="Class conversation">
        <div className={styles.conversationHeader}>
          <div>
            <span>
              {state.channel === "voice" && voiceState === "connected"
                ? "Voice + keyboard"
                : state.channel === "fallback"
                  ? "Text fallback"
                  : "Text channel"}
            </span>
            <strong>{state.currentBeatId.replace("beat-", "")}</strong>
          </div>
          <div className={styles.headerActions}>
            {voiceState !== "connected" ? (
              <button
                disabled={voiceState === "connecting"}
                onClick={connectVoice}
                type="button"
              >
                {voiceState === "connecting" ? "Connecting…" : "Use voice"}
              </button>
            ) : (
              <span className={styles.voiceLive}>● Voice live</span>
            )}
            <button onClick={() => setRecipeOpen(true)} type="button">
              Recipe · {state.recipes.length}
            </button>
          </div>
        </div>
        <div className={styles.transcript} role="log">
          {state.conversation.length === 0 ? (
            <div className={styles.channelHint}>
              <strong>Start with a prediction.</strong>
              <p>
                Ask to explore learning rate, or describe what you think will
                happen before running an experiment.
              </p>
            </div>
          ) : (
            state.conversation.map((entry, index) => (
              <div
                className={
                  entry.role === "student"
                    ? styles.studentMessage
                    : entry.role === "system"
                      ? styles.systemMessage
                    : styles.directorMessage
                }
                key={`${entry.timestamp}-${index}`}
              >
                <span>
                  {entry.role === "student"
                    ? "You"
                    : entry.role === "actor"
                      ? "Actor"
                      : entry.role === "system"
                        ? "Channel"
                        : "Director"}
                </span>
                <p>{entry.text}</p>
              </div>
            ))
          )}
        </div>
        <div className={styles.caption} aria-live="polite">
          <span>Captions</span>
          <p>
            {manager.isDirectorInFlight()
              ? liveCaption?.text ??
                "The Director is reviewing the experiment; the Actor may fill briefly."
              : liveCaption?.text ??
                latestCaption?.text ??
                "Captions are always on."}
          </p>
        </div>
        {state.channel === "fallback" ? (
          <div className={styles.fallbackNotice} role="status">
            Voice was interrupted. Text continues with the same board, bench,
            and conversation.
          </div>
        ) : null}
        {state.errors.at(-1) ? (
          <div className={styles.errorNotice} role="status">
            {state.errors.at(-1)?.message}
          </div>
        ) : null}
        <form className={styles.composer} onSubmit={submit}>
          <label htmlFor="student-message">Your observation or prediction</label>
          <div>
            <input
              disabled={manager.isDirectorInFlight()}
              id="student-message"
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Small learning rates are always safe…"
              value={draft}
            />
            <button
              disabled={manager.isDirectorInFlight() || !draft.trim()}
              type="submit"
            >
              Send
            </button>
          </div>
        </form>
        <audio aria-hidden="true" autoPlay ref={audioRef} />
      </aside>

      {recipeOpen ? (
        <div className={styles.drawerBackdrop}>
          <button
            aria-label="Close experiment recipe"
            className={styles.drawerDismiss}
            onClick={() => setRecipeOpen(false)}
            type="button"
          />
          <aside className={styles.recipeDrawer} aria-label="Experiment recipe">
            <header>
              <div>
                <span>Read-only evidence</span>
                <h2>Experiment recipe</h2>
              </div>
              <button onClick={() => setRecipeOpen(false)} type="button">
                Close
              </button>
            </header>
            {state.recipes.length === 0 ? (
              <p>No directed counterexample has been applied yet.</p>
            ) : (
              <ol>
                {state.recipes.map((record) => (
                  <li key={record.sequence}>
                    <strong>
                      {record.sequence}. {record.misconceptionId}
                    </strong>
                    <dl>
                      <dt>Bench</dt>
                      <dd>{record.benchId}</dd>
                      <dt>{record.presetId ? "Preset" : "Patch"}</dt>
                      <dd>
                        {record.presetId ?? JSON.stringify(record.patch)}
                      </dd>
                      <dt>Rationale</dt>
                      <dd>{record.rationale}</dd>
                    </dl>
                  </li>
                ))}
              </ol>
            )}
          </aside>
        </div>
      ) : null}
    </section>
  );
}
