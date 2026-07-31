"use client";

import {
  type FormEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import lessonPackJson from "@/content/lessons/ml-optimization.lesson-pack.json";
import {
  ActorSession,
  REALTIME_LANGUAGES,
  type ActorSessionCallbacks,
  type ActorConnectionState,
  type CaptionUpdate,
  type RealtimeLanguage,
} from "@/lib/actor/session";
import {
  FakeActorSession,
  type FakeActorConnectFailure,
} from "@/lib/actor/fake-session";
import type { Bench, BenchEvent } from "@/lib/benches/contract";
import { buildBoardCatalog } from "@/lib/board/catalog";
import { BoardSurface } from "@/lib/board/render";
import { boardSnapshot, createBoardStore } from "@/lib/board/store";
import type { BoardStore } from "@/lib/board/store";
import {
  directorResponseSchema,
} from "@/lib/director/types";
import {
  isDemoOpening,
  learnerCopy,
} from "@/lib/i18n/learner-copy";
import { lessonPackSchema } from "@/lib/lesson/types";
import {
  StageManager,
  type DirectorClient,
} from "@/lib/sm/stage-manager";
import { summarizeOptimizerEvents } from "@/lib/summarizer/optimizer";
import type { StoreApi } from "zustand/vanilla";

import styles from "./classroom.module.css";

const pack = lessonPackSchema.parse(lessonPackJson);

const liveDirector: DirectorClient = async (request) => {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15_000);
  let response: Response;
  try {
    response = await fetch("/api/director", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timeout);
  }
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

type ClassroomMode = "normal" | "demo" | "test";

function testDirector(request: Parameters<DirectorClient>[0]) {
  const testWindow = window as typeof window & {
    __msSmithTestDirectorFailure?: boolean;
  };
  if (testWindow.__msSmithTestDirectorFailure) {
    throw new Error("deterministic Director 503");
  }
  const latest = request.context.conversationTail.at(-1)?.text ?? "";
  if (/small learning rates are always safe/i.test(latest)) {
    return Promise.resolve({
      beatId: "beat-condition-number",
      toolCalls: [],
      conclusions: ["Let's test that claim on a different geometry."],
      diagnosis: "m-small-always-safe",
      confirmedPrediction: "Small learning rates are always safe",
    });
  }
  if (/apply (?:the )?canyon/i.test(latest)) {
    return Promise.resolve({
      beatId: "beat-condition-number",
      toolCalls: [
        {
          callId: "test-canyon",
          name: "bench_preset",
          arguments: {
            benchId: "quadratic-optimizer",
            presetId: "tiny-but-slow",
            misconceptionId: "m-small-always-safe",
            rationale:
              "A stable run can still make negligible progress in the flat direction.",
          },
        },
        {
          callId: "test-canyon-challenge",
          name: "board_add",
          arguments: { elementId: "ch-canyon-wall" },
        },
      ],
      conclusions: [
        "Smaller can prevent divergence without making optimization efficient.",
      ],
    });
  }
  if (/yanked .*straight up/i.test(latest)) {
    return Promise.resolve({
      beatId: "beat-transfer-incident",
      toolCalls: [
        {
          callId: "test-yank-challenge",
          name: "board_add",
          arguments: { elementId: "ch-incident-repro" },
        },
      ],
      conclusions: [
        "A single upward yank tests catastrophic instability; bisection instead maps the boundary.",
      ],
    });
  }
  if (/why did eta|what happened to eta/i.test(latest)) {
    return Promise.resolve({
      beatId: request.context.currentBeatId,
      toolCalls: [],
      conclusions: [
        "You interrupted the η run: it had crossed the stability boundary, so the trajectory was oscillating instead of settling.",
      ],
    });
  }
  if (/weather|pizza|movie|weekend/i.test(latest)) {
    return Promise.resolve({
      beatId: request.context.currentBeatId,
      toolCalls: [],
      conclusions: [
        "That is off topic for this class, so let's return to the learning-rate experiment without changing the board.",
      ],
    });
  }
  return Promise.resolve({
    beatId: request.context.currentBeatId,
    toolCalls: [],
    conclusions: ["The deterministic Director received the semantic class state."],
  });
}

export function ClassroomBoard({
  mode = "demo",
  testTransport = false,
  liveDirectorTest = false,
  fakeActorConnectFailure,
}: {
  mode?: ClassroomMode;
  testTransport?: boolean;
  liveDirectorTest?: boolean;
  fakeActorConnectFailure?: FakeActorConnectFailure;
}) {
  return (
    <ClassroomSession
      mode={mode}
      testTransport={testTransport}
      liveDirectorTest={liveDirectorTest}
      fakeActorConnectFailure={fakeActorConnectFailure}
    />
  );
}

function ClassroomSession({
  mode,
  testTransport,
  liveDirectorTest,
  fakeActorConnectFailure,
}: {
  mode: ClassroomMode;
  testTransport: boolean;
  liveDirectorTest: boolean;
  fakeActorConnectFailure?: FakeActorConnectFailure;
}) {
  const catalog = useMemo(() => buildBoardCatalog(pack), []);
  const store = useMemo(() => createBoardStore(catalog), [catalog]);
  const actorRef = useRef<ActorSession | FakeActorSession | null>(null);
  const [liveCaption, setLiveCaption] = useState<CaptionUpdate | null>(null);
  const [directorCaption, setDirectorCaption] = useState<string | null>(null);
  const pendingDirectorCaptionRef = useRef<string | null>(null);
  const manager = useMemo(
    () =>
      new StageManager({
        pack,
        catalog,
        boardStore: store,
        callDirector:
          liveDirectorTest
            ? liveDirector
            : mode === "test" || testTransport
              ? testDirector
              : liveDirector,
        mode,
        injectConclusion: (text, options) => {
          pendingDirectorCaptionRef.current = text.trim();
          setDirectorCaption(text.trim());
          actorRef.current?.injectConclusion(text, options);
        },
      }),
    [catalog, liveDirectorTest, mode, store, testTransport],
  );
  const [, setRevision] = useState(0);
  const [fontCheckCount, setFontCheckCount] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [recipeOpen, setRecipeOpen] = useState(false);
  const [voiceState, setVoiceState] =
    useState<ActorConnectionState>("idle");
  const [realtimeLanguage, setRealtimeLanguage] =
    useState<RealtimeLanguage>("en");
  const realtimeLanguageRef = useRef<RealtimeLanguage>("en");
  const [voiceElapsed, setVoiceElapsed] = useState(0);
  const [channelContinuity, setChannelContinuity] = useState<
    "pending" | "preserved" | "changed"
  >("pending");
  const fakeTransport = mode === "test" || testTransport;
  const audioRef = useRef<HTMLAudioElement>(null);
  const composerInputRef = useRef<HTMLInputElement>(null);
  const demoVoiceOpeningInjectedRef = useRef(false);
  const demoVoiceOpeningRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    const classroom = document.querySelector<HTMLElement>(
      `main.${styles.classroom}`,
    );
    if (!classroom) return;
    classroom.dataset.classroomLayout = recipeOpen ? "recipe" : "recording";
    return () => {
      delete classroom.dataset.classroomLayout;
    };
  }, [recipeOpen]);

  useEffect(
    () => manager.subscribe(() => setRevision((value) => value + 1)),
    [manager],
  );
  useEffect(
    () =>
      store.subscribe((next, previous) => {
        setRevision((value) => value + 1);
        if (
          next.expandedElementId &&
          next.expandedElementId !== previous.expandedElementId
        ) {
          setRecipeOpen(false);
        }
      }),
    [store],
  );
  useEffect(() => {
    let active = true;
    void (async () => {
      const families = ["IBM Plex Serif", "IBM Plex Mono", "IBM Plex Sans"];
      const weights = [400, 500, 600];
      await Promise.all(
        families.flatMap((family) =>
          weights.map((weight) =>
            document.fonts.load(`${weight} 16px "${family}"`),
          ),
        ),
      );
      const count = families.reduce(
        (total, family) =>
          total +
          weights.filter((weight) =>
            document.fonts.check(`${weight} 16px "${family}"`),
          ).length,
        0,
      );
      if (active) setFontCheckCount(count);
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const callbacks: ActorSessionCallbacks = {
        onStateChange: (next) => {
          setVoiceState(next);
          if (next === "closed") manager.setChannel("text");
        },
        onCaption: (caption) => {
          // Student speech arrives on this channel too, but this caption is
          // labelled as the teacher and already has the transcript rail of its
          // own — showing it here puts the learner's words in Ms. Smith's
          // mouth and cuts off whatever she was mid-sentence saying.
          if (caption.speaker === "actor") {
            setLiveCaption(caption);
            if (
              caption.final &&
              pendingDirectorCaptionRef.current?.localeCompare(
                caption.text.trim(),
                undefined,
                { sensitivity: "base", usage: "search" },
              ) === 0
            ) {
              pendingDirectorCaptionRef.current = null;
              setDirectorCaption(null);
            }
          }
          if (caption.final && caption.speaker === "actor") {
            manager.recordActorTranscript(caption.text);
            if (
              mode === "demo" &&
              caption.text.trim() === demoVoiceOpeningRef.current
            ) {
              manager.completeDemoOpening();
            }
          }
        },
        onStudentTranscript: (text, responseLanguage) => {
          pendingDirectorCaptionRef.current = null;
          setDirectorCaption(null);
          setLiveCaption(null);
          return manager.submitVoiceTranscript(
            text,
            responseLanguage ?? realtimeLanguageRef.current,
          );
        },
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
      };
    const actor =
      mode === "test" || testTransport
        ? new FakeActorSession(callbacks, {
            connectFailure: fakeActorConnectFailure,
          })
        : new ActorSession({
            brief: pack.brief,
            callbacks,
            language: "en",
          });
    actorRef.current = actor;
    return () => {
      actorRef.current = null;
      actor.close();
    };
  }, [fakeActorConnectFailure, manager, mode, testTransport]);

  useEffect(() => {
    if (voiceState !== "connected") {
      setVoiceElapsed(0);
      return;
    }
    const timer = window.setInterval(
      () => setVoiceElapsed((value) => value + 1),
      1_000,
    );
    return () => window.clearInterval(timer);
  }, [voiceState]);

  useEffect(() => {
    if (mode === "normal" && testTransport) {
      manager.startNormalOpening();
    }
  }, [manager, mode, testTransport]);

  useEffect(() => {
    (
      window as typeof window & {
        __msSmith?: {
          board: typeof store;
          manager: StageManager;
          snapshot: () => ReturnType<StageManager["getSnapshot"]>;
          fakeActor: FakeActorSession | null;
        };
      }
    ).__msSmith = {
      board: store,
      manager,
      snapshot: () => manager.getSnapshot(),
      fakeActor:
        actorRef.current instanceof FakeActorSession
          ? actorRef.current
          : null,
    };
  }, [manager, store, voiceState]);

  const onBenchReady = useCallback(
    (benchId: string, bench: Bench) => manager.registerBench(benchId, bench),
    [manager],
  );
  const onBenchEvent = useCallback(
    (benchId: string, event: BenchEvent) => {
      if (event.type === "state") {
        manager.evaluateVisibleChallenges(benchId);
        return;
      }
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
  const voiceFallbackDetail = [...state.executionHistory]
    .reverse()
    .find(
      (entry) =>
        entry.kind === "fallback" && entry.name === "voice-to-text",
    )?.detail;
  // A Director round returns its conclusions as several consecutive entries.
  // Voice speaks them in order; without voice the caption is the only channel,
  // so show the whole run instead of stranding all but the last one in state.
  // The run still has to survive later student turns, so start from the last
  // teacher entry anywhere in the log rather than from the end.
  const isTeacher = (entry: (typeof state.conversation)[number]) =>
    entry.role === "director" || entry.role === "actor";
  const lastTeacherIndex = state.conversation.findLastIndex(isTeacher);
  let firstOfTurn = lastTeacherIndex;
  while (firstOfTurn > 0 && isTeacher(state.conversation[firstOfTurn - 1])) {
    firstOfTurn -= 1;
  }
  const latestCaptionText =
    lastTeacherIndex === -1
      ? undefined
      : state.conversation
          .slice(firstOfTurn, lastTeacherIndex + 1)
          .map((entry) => entry.text)
          .join(" ");
  const latestStudent = [...state.conversation]
    .reverse()
    .find((entry) => entry.role === "student");
  const boardState = store.getState();
  const boardElements = boardState.boards.flatMap((board) =>
    board.elements.map((element) => ({ ...element, board: board.index + 1 })),
  );
  const challengeElements = boardElements.filter(
    (element) => element.type === "challenge",
  );
  const formatVoiceTime = `${String(Math.floor(voiceElapsed / 60)).padStart(
    2,
    "0",
  )}:${String(voiceElapsed % 60).padStart(2, "0")}`;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const text = draft;
    setDraft("");
    actorRef.current?.sendKeyboardText(text);
    await manager.submitText(text, realtimeLanguageRef.current);
  };

  const connectVoice = async () => {
    const before = manager.getSnapshot();
    const boardBefore = boardSnapshot(store.getState());
    const connected = await actorRef.current?.connect();
    if (connected) {
      manager.setChannel("voice");
      if (
        mode === "demo" &&
        !demoVoiceOpeningInjectedRef.current
      ) {
        // Voice connection starts the demo. The bench is revealed only after
        // the Actor finishes the opening line.
        const opening =
          learnerCopy(realtimeLanguageRef.current).demoOpening;
        manager.startDemoOpening(realtimeLanguageRef.current);
        demoVoiceOpeningRef.current = opening;
        const injected =
          actorRef.current?.injectConclusion(opening);
        demoVoiceOpeningInjectedRef.current = injected !== false;
      }
      setChannelContinuity("pending");
      return;
    }
    const after = manager.getSnapshot();
    const conversationPrefixPreserved =
      JSON.stringify(
        after.conversation.slice(0, before.conversation.length),
      ) === JSON.stringify(before.conversation);
    setChannelContinuity(
      JSON.stringify(boardSnapshot(store.getState())) ===
        JSON.stringify(boardBefore) &&
        JSON.stringify(after.declaredBenches) ===
          JSON.stringify(before.declaredBenches) &&
        conversationPrefixPreserved
        ? "preserved"
        : "changed",
    );
  };

  return (
    <section
      className={styles.classShell}
      data-classroom-layout={recipeOpen ? "recipe" : "recording"}
    >
      <div className={styles.voiceReminder} role="note">
        <span aria-hidden="true">🎧</span>
        <span>Wear headphones in voice mode, or Ms.Smith will hear an echo.</span>
      </div>
      <div className={styles.boardColumn}>
        <BoardSurface
          catalog={catalog}
          store={store}
          showBoardHistory={recipeOpen}
          onBenchEvent={onBenchEvent}
          onBenchReady={onBenchReady}
          onBenchSemanticEvent={onBenchSemanticEvent}
          onChallengePrediction={(challengeId, optionIndex) =>
            manager.recordChallengePrediction(challengeId, optionIndex)
          }
          onChallengeVerdict={(challengeId) =>
            manager.evaluateChallenge(challengeId)
          }
        />
      </div>

      {mode === "test" || testTransport ? (
        <AcceptanceHarness
          actor={
            actorRef.current instanceof FakeActorSession
              ? actorRef.current
              : null
          }
          channelContinuity={channelContinuity}
          manager={manager}
          fontCheckCount={fontCheckCount}
          onRecipeOpenChange={setRecipeOpen}
          recipeOpen={recipeOpen}
          store={store}
        />
      ) : null}

      <aside
        aria-hidden={recipeOpen}
        className={styles.verdictRail}
        aria-label="Verdict rail"
      >
        <header>
          <div>
            <span>Learning evidence</span>
            <strong>Verdict rail</strong>
          </div>
          <button onClick={() => setRecipeOpen(true)} type="button">
            Recipes
          </button>
        </header>
        <div className={styles.verdictItems}>
          {state.predictions.slice(-8).map((prediction, index) => {
            const recipe = state.recipes.find(
              (item) =>
                item.misconceptionId === prediction.misconceptionId,
            );
            return (
              <article
                className={recipe ? styles.provenWrong : styles.priorVerdict}
                key={`${prediction.timestamp}-${index}`}
              >
                <span>{recipe ? "PROVEN WRONG" : "EARLIER CLAIM"}</span>
                <p>“{prediction.text}”</p>
                <small>
                  source {recipe?.presetId ?? "student prediction"} · board{" "}
                  {prediction.challengeId
                    ? challengeElements.find(
                        (item) => item.elementId === prediction.challengeId,
                      )?.board ?? boardState.activeBoardIndex + 1
                    : boardState.activeBoardIndex + 1}
                </small>
              </article>
            );
          })}
          {challengeElements
            .filter((challenge) => !challenge.verdictResult)
            .slice(-1)
            .map((challenge) => (
              <article className={styles.pendingVerdict} key={challenge.instanceId}>
                <span>pending</span>
                <p>{challenge.elementId}</p>
                <small>
                  source {challenge.benchId} · board {challenge.board}
                </small>
              </article>
            ))}
        </div>
        <dl className={styles.sidebarStats}>
          <div>
            <dt>elements on board</dt>
            <dd>{boardElements.length}</dd>
          </div>
          <div>
            <dt>student predictions</dt>
            <dd>{state.predictions.length}</dd>
          </div>
          <div>
            <dt>snapshot</dt>
            <dd>saved</dd>
          </div>
        </dl>
      </aside>

      <aside className={styles.conversation} aria-label="Class conversation">
        <div className={styles.conversationHeader}>
          <div>
            <span>
              {fakeTransport && state.channel !== "voice"
                ? "FakeActor · text channel"
                : state.channel === "voice" && voiceState === "connected"
                ? "Voice + keyboard"
                : state.channel === "fallback"
                  ? "Text mode"
                  : "Text channel"}
            </span>
            <strong>{state.currentBeatId.replace("beat-", "")}</strong>
          </div>
          <div className={styles.headerActions}>
            <label className={styles.languageControl}>
              <span>Voice language</span>
              <select
                aria-label="Realtime voice and speech recognition language"
                disabled={voiceState === "connecting"}
                onChange={(event) => {
                  const language = event.target.value as RealtimeLanguage;
                  setRealtimeLanguage(language);
                  realtimeLanguageRef.current = language;
                  manager.setResponseLanguage(language);
                  if (actorRef.current instanceof ActorSession) {
                    actorRef.current.setLanguage(language);
                  }
                }}
                title="Changes Realtime voice, speech recognition, and Director conclusions"
                value={realtimeLanguage}
              >
                {REALTIME_LANGUAGES.map((language) => (
                  <option key={language.code} value={language.code}>
                    {language.label}
                  </option>
                ))}
              </select>
            </label>
            {fakeTransport && state.channel !== "voice" ? (
              <span className={styles.degradedPill}>
                Fake Actor · text only · Realtime off
              </span>
            ) : state.channel === "fallback" ? (
              <>
                <span className={styles.degradedPill}>
                  text only · same class state
                </span>
                <button
                  disabled={voiceState === "connecting"}
                  onClick={connectVoice}
                  type="button"
                >
                  {voiceState === "connecting" ? "Connecting…" : "Retry voice"}
                </button>
              </>
            ) : voiceState !== "connected" ? (
              <button
                className={styles.voiceStartButton}
                disabled={voiceState === "connecting"}
                onClick={connectVoice}
                type="button"
              >
                {voiceState === "connecting"
                  ? "Connecting…"
                  : "Use voice & start"}
              </button>
            ) : (
              <span className={styles.voiceLive}>
                <i />
                voice live · {formatVoiceTime}
              </span>
            )}
          </div>
        </div>
        <div className={styles.transcript} role="log">
          {state.conversation.length === 0 ? (
            <div className={styles.channelHint}>
              <strong>Make a prediction first.</strong>
              <p>
                Say what you expect when the learning rate changes, then test it
                on the bench.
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
        <div className={styles.studentTranscript}>
          <button
            aria-label={
              state.channel === "fallback"
                ? "Retry voice connection"
                : "Connect voice input"
            }
            disabled={
              voiceState === "connecting" || voiceState === "connected"
            }
            onClick={connectVoice}
            type="button"
          >
            🎙
          </button>
          <div
            aria-label="Voice waveform"
            className={styles.waveform}
            data-speaking={voiceState === "connected"}
          >
            {[8, 17, 25, 13, 7].map((height, index) => (
              <i key={index} style={{ height }} />
            ))}
          </div>
          <div>
            {voiceState === "connected" ? (
              <span className={styles.inlineChannelPill}>
                <i />
                voice live · {formatVoiceTime}
              </span>
            ) : state.channel === "fallback" ? (
              <span className={styles.inlineDegradedPill}>
                text only · same class state
              </span>
            ) : null}
            <span>student · transcript</span>
            <p>{latestStudent?.text ?? "Voice and keyboard share one class."}</p>
          </div>
          <button
            className={styles.typeInstead}
            onClick={() => composerInputRef.current?.focus()}
            type="button"
          >
            ⌨ type instead
          </button>
        </div>
        <div className={styles.caption} aria-live="polite">
          <span>Ms.Smith</span>
          <p>
            {manager.isDirectorInFlight()
              ? directorCaption ??
                "The Director is checking the experiment; your teacher will continue shortly."
              : directorCaption ??
                liveCaption?.text ??
                latestCaptionText ??
                "Captions are always on."}
          </p>
        </div>
        {state.lessonComplete ? (
          <div className={styles.courseComplete} role="status">
            <strong>Course complete</strong>
            <span>Your board, evidence, and experiment history are saved.</span>
          </div>
        ) : null}
        {state.channel === "fallback" ? (
          <div
            className={styles.fallbackNotice}
            data-testid="voice-fallback-notice"
            role="status"
          >
            <strong>{learnerCopy(realtimeLanguage).voiceFallbackTitle}</strong>
            <p>
              {voiceFallbackDetail ??
                learnerCopy(realtimeLanguage).voiceFallbackMessage}
            </p>
            <p>{learnerCopy(realtimeLanguage).voiceFallbackContinuation}</p>
          </div>
        ) : null}
        {state.directorFallback ? (
          <div className={styles.directorFallback} role="alert">
            <strong>{learnerCopy(realtimeLanguage).directorFallbackTitle}</strong>
            <p>{state.directorFallback.message}</p>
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
              ref={composerInputRef}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Is a smaller learning rate always safer?"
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
                <h2>Experiment recipes</h2>
              </div>
              <button onClick={() => setRecipeOpen(false)} type="button">
                Close ›
              </button>
            </header>
            {state.recipes.length === 0 ? (
              <p>
                After a directed counterexample runs, its misconception,
                parameters, and rationale are recorded here.
              </p>
            ) : (
              <ol>
                {state.recipes.map((record) => (
                  <li key={record.sequence}>
                    <strong>Recipe {record.sequence}</strong>
                    <section>
                      <h3>diagnosed misconception</h3>
                      <blockquote>
                        “
                        {state.predictions
                          .filter(
                            (prediction) =>
                              prediction.misconceptionId ===
                              record.misconceptionId,
                          )
                          .at(-1)?.text ??
                          pack.misconceptions.find(
                            (item) => item.id === record.misconceptionId,
                          )?.claim ??
                          record.misconceptionId}
                        ”
                      </blockquote>
                      <small>{record.misconceptionId}</small>
                    </section>
                    <section>
                      <h3>counterexample</h3>
                      <b>{record.presetId ?? "parameter patch"}</b>
                      <p>
                        {record.benchId} ·{" "}
                        {record.presetId
                          ? "directed preset delta"
                          : JSON.stringify(record.patch)}
                      </p>
                    </section>
                    <section>
                      <h3>selection rationale</h3>
                      <p>{record.rationale}</p>
                    </section>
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

function AcceptanceHarness({
  manager,
  store,
  actor,
  channelContinuity,
  fontCheckCount,
  recipeOpen,
  onRecipeOpenChange,
}: {
  manager: StageManager;
  store: StoreApi<BoardStore>;
  actor: FakeActorSession | null;
  channelContinuity: "pending" | "preserved" | "changed";
  fontCheckCount: number | null;
  recipeOpen: boolean;
  onRecipeOpenChange: (open: boolean) => void;
}) {
  const [, setRevision] = useState(0);
  const [harnessVisible, setHarnessVisible] = useState(true);
  const [layoutEvidence, setLayoutEvidence] = useState<
    Array<{
      label: string;
      rects: Array<{
        id: string | null;
        x: number;
        y: number;
        width: number;
        height: number;
      }>;
    }>
  >([]);
  useEffect(
    () => manager.subscribe(() => setRevision((value) => value + 1)),
    [manager],
  );
  useEffect(
    () => store.subscribe(() => setRevision((value) => value + 1)),
    [store],
  );
  const snapshot = manager.getSnapshot();
  const board = store.getState();
  const run = (action: () => unknown | Promise<unknown>) => {
    void Promise.resolve(action()).finally(() =>
      setRevision((value) => value + 1),
    );
  };
  const seedFixedPath = () => {
    const existingIds = new Set(
      store
        .getState()
        .boards.flatMap((item) => item.elements)
        .map((element) => element.elementId),
    );
    if (!existingIds.has("quadratic-optimizer")) {
      manager.executeTool("board_add", { elementId: "quadratic-optimizer" });
    }
    manager.executeTool("bench_preset", {
      benchId: "quadratic-optimizer",
      presetId: "knife-edge",
    });
    if (!existingIds.has("ch-find-max-eta")) {
      manager.executeTool("board_add", { elementId: "ch-find-max-eta" });
    }
  };
  const emitSearchStrategy = async () => {
    const eta = [0.5, 1.1, 0.7, 0.95, 0.82, 0.9, 0.86, 0.88];
    const events: BenchEvent[] = eta.map((value, index) => ({
      type: "drag-eta",
      eta: value,
      timestamp: index * 120,
    }));
    for (const summary of summarizeOptimizerEvents(events)) {
      manager.addSemanticEvent({
        type: summary.type,
        message: summary.message,
        timestamp: Date.now(),
        data: JSON.parse(JSON.stringify(summary)) as never,
      });
    }
    await manager.submitText("I narrowed the interval by bisection.");
  };
  const emitYankStrategy = async () => {
    const events: BenchEvent[] = [0.05, 1.2].map((eta, index) => ({
      type: "drag-eta",
      eta,
      timestamp: index * 120,
    }));
    for (const summary of summarizeOptimizerEvents(events)) {
      manager.addSemanticEvent({
        type: summary.type,
        message: summary.message,
        timestamp: Date.now(),
        data: JSON.parse(JSON.stringify(summary)) as never,
      });
    }
    await manager.submitText("I yanked eta straight up.");
  };
  const exerciseIllegalBoundary = () => {
    manager.executeTool("bench_preset", {
      benchId: "quadratic-optimizer",
      presetId: "not-a-preset",
    });
    manager.executeTool("bench_set_state", {
      benchId: "quadratic-optimizer",
      patch: { eta: 999 },
    });
    manager.executeTool(
      "board_add",
      { elementId: "gd-update" },
      "actor",
    );
  };
  const boardState = JSON.stringify({
    active: board.activeBoardIndex,
    viewed: board.viewedBoardIndex,
    boards: board.boards.map((item) => ({
      index: item.index,
      elements: item.elements.map((element) => ({
        id: element.elementId,
        board: element.placement.board,
        column: element.placement.column,
        top: element.placement.top,
        height: element.placement.height,
        selected:
          element.type === "challenge" ? element.selectedOption : undefined,
        verdict:
          element.type === "challenge" ? element.verdictResult : undefined,
        preset: element.type === "bench" ? element.presetId : undefined,
      })),
    })),
    highlight: board.highlight,
    expanded: board.expandedElementId,
  });
  const captureLayout = () => {
    const rects = Array.from(
      document.querySelectorAll<HTMLElement>("[data-element-id]"),
    ).map((element) => {
      const rect = element.getBoundingClientRect();
      return {
        id: element.getAttribute("data-element-id"),
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
      };
    });
    setLayoutEvidence((current) => [
      ...current,
      { label: recipeOpen ? "drawer-open" : "drawer-closed", rects },
    ]);
  };
  const layoutPass =
    layoutEvidence.length >= 3 &&
    layoutEvidence.slice(-3).every(
      (entry) =>
        JSON.stringify(entry.rects) ===
        JSON.stringify(layoutEvidence.at(-3)?.rects),
    );
  const demoOpeningVerbatim = isDemoOpening(
    snapshot.conversation[0]?.text,
  );
  const latestExecution = snapshot.executionHistory.at(-1);
  const challengeEvidence = board.boards
    .flatMap((item) => item.elements)
    .filter((element) => element.type === "challenge")
    .map(
      (element) =>
        `${element.elementId}:${element.attemptsUsed ?? 0}:${element.verdictResult ?? "pending"}`,
    )
    .join(",");
  const safePrediction = snapshot.predictions.find(
    (prediction) => prediction.misconceptionId === "m-small-always-safe",
  );
  const canyonRecipe = snapshot.recipes.find(
    (recipe) => recipe.misconceptionId === "m-small-always-safe",
  );
  const recipeIds = new Set(
    pack.benches.flatMap((bench) => bench.presets.map((preset) => preset.id)),
  );
  const misconceptionIds = new Set(
    pack.misconceptions.map((misconception) => misconception.id),
  );
  const recipesLegal = snapshot.recipes.every(
    (recipe) =>
      typeof recipe.presetId === "string" &&
      recipeIds.has(recipe.presetId) &&
      misconceptionIds.has(recipe.misconceptionId),
  );
  const highlightedCount = board.highlight ? 1 : 0;

  return (
    <aside
      aria-label="E2E acceptance harness"
      style={{
        background: "rgba(15, 25, 21, 0.97)",
        border: "1px solid #587064",
        borderRadius: 10,
        bottom: 10,
        color: "white",
        maxHeight: "52vh",
        overflow: "auto",
        padding: 10,
        display: harnessVisible ? "block" : "none",
        position: "fixed",
        right: 10,
        width: "min(520px, calc(100vw - 20px))",
        zIndex: 90,
      }}
    >
      <header>
        <strong>Deterministic browser harness</strong>
        <span data-testid="realtime-network-calls">
          Realtime network calls: {snapshot.realtimeNetworkCalls}
        </span>
        <span data-testid="font-trio-check">
          Font trio: {fontCheckCount === null ? "pending" : `${fontCheckCount}/9`}
        </span>
        <button onClick={() => setHarnessVisible(false)} type="button">
          Hide harness
        </button>
      </header>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 5,
          marginBlock: 8,
        }}
      >
        <button
          onClick={() => {
            window.location.reload();
          }}
          type="button"
        >
          Reset test class
        </button>
        <button onClick={() => run(seedFixedPath)} type="button">
          1 · Seed fixed path
        </button>
        <button
          onClick={() =>
            run(() => manager.recordChallengePrediction("ch-find-max-eta", 0))
          }
          type="button"
        >
          2 · Wrong prediction
        </button>
        <button
          onClick={() =>
            run(() => {
              manager.executeTool("bench_set_state", {
                benchId: "quadratic-optimizer",
                patch: { eta: 1.1 },
              });
            })
          }
          type="button"
        >
          3 · η 1.1 + pure verdict
        </button>
        <button onClick={() => run(emitSearchStrategy)} type="button">
          4 · Real summarizer sequence
        </button>
        <button onClick={() => run(emitYankStrategy)} type="button">
          4b · η-yank strategy
        </button>
        <button
          onClick={() =>
            run(() => manager.submitText("Small learning rates are always safe"))
          }
          type="button"
        >
          5 · Confirm safe claim
        </button>
        <button
          onClick={() => run(() => manager.submitText("Apply the canyon now"))}
          type="button"
        >
          6 · Apply directed canyon
        </button>
        <button
          onClick={() =>
            run(() => {
              manager.recordChallengePrediction("ch-canyon-wall", 1);
              manager.evaluateChallenge("ch-canyon-wall");
            })
          }
          type="button"
        >
          7 · Auto-judge canyon
        </button>
        <button onClick={() => run(exerciseIllegalBoundary)} type="button">
          Illegal no-ops
        </button>
        <button
          onClick={() =>
            run(async () => {
              (
                window as typeof window & {
                  __msSmithTestDirectorFailure?: boolean;
                }
              ).__msSmithTestDirectorFailure = true;
              await manager.submitText("Trigger deterministic failure");
              (
                window as typeof window & {
                  __msSmithTestDirectorFailure?: boolean;
                }
              ).__msSmithTestDirectorFailure = false;
            })
          }
          type="button"
        >
          Director 503 fallback
        </button>
        <button
          onClick={() =>
            run(async () => {
              await actor?.connect();
              manager.setChannel("voice");
              await actor?.emitStudentTranscript("Fake voice transcript");
            })
          }
          type="button"
        >
          Fake voice transcript
        </button>
        <button
          onClick={() =>
            run(() =>
              manager.executeTool(
                "bench_preset",
                {
                  benchId: "quadratic-optimizer",
                  presetId: "round-bowl",
                },
                "actor",
              ),
            )
          }
          type="button"
        >
          Actor overreach
        </button>
        <button
          onClick={() => run(() => actor?.interrupt("local fake interruption"))}
          type="button"
        >
          Fake interruption
        </button>
        <button
          onClick={() =>
            run(() =>
              manager.submitText(
                "Why did eta cross the boundary in the run I interrupted?",
              ),
            )
          }
          type="button"
        >
          On-topic interruption
        </button>
        <button
          onClick={() =>
            run(() =>
              manager.submitText("What will the weather be, and should I order pizza?"),
            )
          }
          type="button"
        >
          Off-topic interruption
        </button>
        <button
          onClick={() => run(() => store.getState().boardBreak())}
          type="button"
        >
          Board break
        </button>
        <button
          onClick={() =>
            run(() => {
              const existingIds = new Set(
                store
                  .getState()
                  .boards.flatMap((item) => item.elements)
                  .map((element) => element.elementId),
              );
              for (const id of [
                "gd-update",
                "eigen-update",
                "stability",
                "ch-canyon-wall",
                "condition-number",
                "fig-condition-number",
              ]) {
                if (!existingIds.has(id)) {
                  manager.executeTool("board_add", { elementId: id });
                  existingIds.add(id);
                }
              }
            })
          }
          type="button"
        >
          Fill columns + boards
        </button>
        <button
          onClick={() =>
            run(() => {
              store.getState().viewBoard(0);
              manager.executeTool("board_add", { elementId: "kp-three-goals" });
            })
          }
          type="button"
        >
          Review old + append active
        </button>
        <button
          onClick={() =>
            run(() =>
              manager.executeTool("expand", {
                elementId: "quadratic-optimizer",
              }),
            )
          }
          type="button"
        >
          Expand bench
        </button>
        <button
          onClick={() =>
            run(() =>
              manager.executeTool("collapse", {
                elementId: "quadratic-optimizer",
              }),
            )
          }
          type="button"
        >
          Collapse bench
        </button>
        <button
          onClick={() =>
            run(() => {
              const current = store.getState();
              const target = current.boards[
                current.activeBoardIndex
              ]?.elements.at(-1);
              if (!target) return;
              manager.executeTool("board_highlight", {
                elementId: target.elementId,
                ...(target.type === "bench" ? { part: "ball" } : {}),
              });
            })
          }
          type="button"
        >
          Highlight active
        </button>
        <button onClick={captureLayout} type="button">
          Capture board rects
        </button>
        <button
          onClick={() => onRecipeOpenChange(!recipeOpen)}
          type="button"
        >
          {recipeOpen ? "Close recipe drawer" : "Open recipe drawer"}
        </button>
        <button data-testid="layout-invariant" disabled type="button">
          Layout byte-identical:{" "}
          {layoutEvidence.length < 3 ? "pending" : layoutPass ? "yes" : "no"}
        </button>
        <button data-testid="fake-actor-network" disabled type="button">
          Fake Actor network calls: {actor?.networkCalls ?? "not attached"}
        </button>
        <button data-testid="fallback-test-mode" disabled type="button">
          Fallback test mode: {actor?.connectFailure ?? "none"}
        </button>
        <button data-testid="channel-continuity" disabled type="button">
          Channel continuity: {channelContinuity}
        </button>
        <button data-testid="demo-opening-verbatim" disabled type="button">
          Demo opening verbatim: {demoOpeningVerbatim ? "yes" : "not applicable"}
        </button>
        <button data-testid="walkthrough-state" disabled type="button">
          Walkthrough state: boards {board.boards.length}; active{" "}
          {board.activeBoardIndex + 1}; viewed {board.viewedBoardIndex + 1};
          recipes {snapshot.recipes.length}; predictions{" "}
          {snapshot.predictions.length}; Director inputs{" "}
          {snapshot.directorInputs.length}; errors {snapshot.errors.length}
        </button>
        <button data-testid="latest-execution" disabled type="button">
          Last execution:{" "}
          {latestExecution
            ? `${latestExecution.kind}/${latestExecution.name}/${latestExecution.status}/${latestExecution.detail}`
            : "none"}
        </button>
        <button data-testid="challenge-evidence" disabled type="button">
          Challenge attempts: {challengeEvidence || "none"}
        </button>
        <button data-testid="conversation-evidence" disabled type="button">
          Conversation tail:{" "}
          {snapshot.conversation
            .slice(-2)
            .map((message) => `${message.role}:${message.text}`)
            .join(" | ") || "none"}
        </button>
        <button data-testid="causal-order" disabled type="button">
          Canyon after safe prediction:{" "}
          {safePrediction && canyonRecipe
            ? canyonRecipe.timestamp > safePrediction.timestamp
              ? "yes"
              : "no"
            : "pending"}
        </button>
        <button data-testid="invariant-summary" disabled type="button">
          Invariants: recipes {recipesLegal ? "legal" : "illegal"}; raw pointer{" "}
          {snapshot.directorInputs.some(
            (input) => input.containsRawPointerEvents,
          )
            ? "present"
            : "absent"}
          ; highlight count {highlightedCount}; active boards 1
        </button>
      </div>
      <details open>
        <summary>Stable acceptance evidence</summary>
        <pre
          data-testid="class-state-log"
          style={{ maxHeight: 180, overflow: "auto", whiteSpace: "pre-wrap" }}
        >
          {JSON.stringify(
            {
              currentBeatId: snapshot.currentBeatId,
              predictions: snapshot.predictions,
              recipes: snapshot.recipes,
              directorInputs: snapshot.directorInputs,
              conversation: snapshot.conversation,
              fallback: snapshot.directorFallback,
              errors: snapshot.errors,
              executionHistory: snapshot.executionHistory,
              realtimeNetworkCalls: snapshot.realtimeNetworkCalls,
            },
            null,
            2,
          )}
        </pre>
        <pre
          data-testid="board-state-log"
          style={{ maxHeight: 100, overflow: "auto", whiteSpace: "pre-wrap" }}
        >
          {boardState}
        </pre>
        <pre
          data-testid="layout-evidence-log"
          style={{ maxHeight: 120, overflow: "auto", whiteSpace: "pre-wrap" }}
        >
          {JSON.stringify(layoutEvidence)}
        </pre>
      </details>
    </aside>
  );
}
