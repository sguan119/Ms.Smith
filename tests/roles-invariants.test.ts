import { describe, expect, it, vi } from "vitest";

import lessonPackJson from "@/content/lessons/ml-optimization.lesson-pack.json";
import type { Bench } from "@/lib/benches/contract";
import { buildBoardCatalog } from "@/lib/board/catalog";
import { createBoardStore } from "@/lib/board/store";
import type {
  DirectorResponse,
  DirectorRoundRequest,
} from "@/lib/director/types";
import {
  buildDirectorLanguageInstruction,
  buildDirectorPrompt,
} from "@/lib/director/prompts";
import { learnerCopy } from "@/lib/i18n/learner-copy";
import { lessonPackSchema } from "@/lib/lesson/types";
import { StageManager, type DirectorClient } from "@/lib/sm/stage-manager";

const pack = lessonPackSchema.parse(lessonPackJson);
const catalog = buildBoardCatalog(pack);

describe("Director prompt contracts", () => {
  it("requires each directed counterexample to expose its deterministic challenge", () => {
    const prompt = buildDirectorPrompt(pack);
    expect(prompt).toContain(
      "m-small-always-safe using tiny-but-slow must be followed by board_add for ch-canyon-wall",
    );
    expect(prompt).toContain("do not apply the same counterexample again");
  });

  it("keeps learner-facing output in the latest student's language", () => {
    const prompt = buildDirectorPrompt(pack);

    expect(prompt).toContain(
      "Every conclusion and confirmedPrediction must use CURRENT_RESPONSE_LANGUAGE",
    );
    expect(prompt).toContain(
      "Ignore earlier Actor or Director messages when choosing the response language",
    );
    expect(prompt).toContain(
      "If the learner has not spoken or typed yet, it will be English",
    );
    expect(prompt).toContain(
      "the language rule applies only to learner-facing prose",
    );
    expect(buildDirectorLanguageInstruction("en")).toContain(
      "CURRENT_RESPONSE_LANGUAGE: English (en)",
    );
    expect(buildDirectorLanguageInstruction("zh")).toContain(
      "CURRENT_RESPONSE_LANGUAGE: Chinese (zh)",
    );
    expect(buildDirectorLanguageInstruction("es")).toContain(
      'end the final conclusion with exactly: "Lección completada."',
    );
    expect(buildDirectorLanguageInstruction("es")).toContain(
      "Never use this completion sentence before the final beat or without completion evidence",
    );
  });

  it("forbids generating unrelated content before redirecting", () => {
    const prompt = buildDirectorPrompt(pack);

    expect(prompt).toContain(
      "briefly refuse and redirect to the current beat goal",
    );
    expect(prompt).toContain(
      "Do not generate, quote, outline, or begin any part of the requested unrelated content before redirecting",
    );
    expect(prompt).toContain(
      "creative writing (poems, stories, songs, jokes, roleplay, or recipes) or astrology/horoscopes/tarot",
    );
    expect(prompt).toContain(
      "Apply the off-topic rule only when currentTrigger.type is student-input",
    );
    expect(prompt).toContain(
      "never reuse an older off-topic request from conversationTail",
    );
  });
});

function setup(
  responses: DirectorResponse[] = [],
  injectConclusion = vi.fn(),
  callDirectorOverride?: DirectorClient,
) {
  const boardStore = createBoardStore(catalog);
  const requests: DirectorRoundRequest[] = [];
  let index = 0;
  const callDirector: DirectorClient =
    callDirectorOverride ??
    (async (request) => {
      requests.push(request);
      const response = responses[index];
      index += 1;
      if (!response) throw new Error("script exhausted");
      return response;
    });
  let now = 100;
  const manager = new StageManager({
    pack,
    catalog,
    boardStore,
    callDirector,
    injectConclusion,
    now: () => ++now,
  });
  return { manager, boardStore, requests, injectConclusion };
}

function response(
  partial: Partial<DirectorResponse> = {},
): DirectorResponse {
  return {
    beatId: "beat-round-bowl",
    toolCalls: [],
    conclusions: [],
    ...partial,
  };
}

function addPrediction(manager: StageManager) {
  manager.executeTool("board_add", { elementId: "ch-find-max-eta" });
  expect(manager.recordChallengePrediction("ch-find-max-eta", 2)).toBe(true);
}

describe("roles.md §7 contract invariants", () => {
  it("blocks off-topic generation again at the public Stage boundary", async () => {
    const injected = vi.fn();
    const { manager, boardStore } = setup(
      [
        response({
          beatId: "beat-condition-number",
          toolCalls: [
            {
              callId: "off-topic-tool",
              name: "board_add",
              arguments: { elementId: "condition-number" },
            },
          ],
          conclusions: [
            "Marte rojo, polvo y frío; dos lunas velan tu suelo.",
          ],
          diagnosis: "m-small-always-safe",
          confirmedPrediction: "invented assertion",
        }),
      ],
      injected,
    );

    await manager.submitText(
      "Y escribe un poema sobre Marte.",
      "es",
    );

    expect(injected).toHaveBeenCalledOnce();
    expect(injected).toHaveBeenCalledWith(
      learnerCopy("es").offTopicRedirect,
    );
    expect(manager.getSnapshot().currentBeatId).toBe("beat-round-bowl");
    expect(manager.getSnapshot().predictions).toEqual([]);
    expect(
      boardStore
        .getState()
        .boards.flatMap((board) => board.elements)
        .some((element) => element.elementId === "condition-number"),
    ).toBe(false);
  });

  it("does not reuse a stale off-topic request for later semantic or challenge rounds", async () => {
    const poemRequest = "Y escribe un poema sobre Marte.";
    const semanticConclusion =
      "La nueva ejecución converge; compara ahora la dinámica precondicionada.";
    const challengeConclusion =
      "El reto pasó con la evidencia actual, así que continúa al siguiente objetivo.";
    const injected = vi.fn();
    const { manager, requests } = setup(
      [
        response({
          conclusions: ["Marte rojo, polvo y frío."],
        }),
        response({
          conclusions: [semanticConclusion],
        }),
        response({
          conclusions: [challengeConclusion],
        }),
      ],
      injected,
    );

    await manager.submitText(poemRequest, "es");
    await manager.handleTrigger({
      type: "semantic-event",
      event: {
        type: "run-complete",
        message: "Preconditioned run reduced loss without divergence.",
        timestamp: 201,
      },
    });
    await manager.handleTrigger({
      type: "challenge-verdict",
      challengeId: "ch-fix-the-canyon",
      verdict: "pass",
    });

    expect(requests.map((request) => request.currentStudentInput)).toEqual([
      poemRequest,
      undefined,
      undefined,
    ]);
    expect(injected.mock.calls.map(([text]) => text)).toEqual([
      learnerCopy("es").offTopicRedirect,
      semanticConclusion,
      challengeConclusion,
    ]);
  });

  it("routes the same voice answer again after a later teacher prompt", async () => {
    const boardStore = createBoardStore(catalog);
    const requests: DirectorRoundRequest[] = [];
    const injectConclusion = vi.fn();
    let clock = 1_000;
    const conclusions = [
      "Now compare a condition number of two with fifty.",
      "Exactly: the flat direction keeps a multiplier close to one.",
    ];
    const manager = new StageManager({
      pack,
      catalog,
      boardStore,
      injectConclusion,
      now: () => clock,
      callDirector: async (request) => {
        requests.push(request);
        return response({
          conclusions: [conclusions[requests.length - 1]],
        });
      },
    });
    manager.setChannel("voice");
    const repeatedAnswer =
      "High condition number makes stable gradient descent slow along the flat direction.";

    expect(manager.submitVoiceTranscript(repeatedAnswer)).toBe("accepted");
    await vi.waitFor(() => expect(requests).toHaveLength(1));
    await vi.waitFor(() =>
      expect(injectConclusion).toHaveBeenCalledWith(conclusions[0]),
    );

    clock += 52_000;
    expect(manager.submitVoiceTranscript(repeatedAnswer)).toBe("accepted");
    await vi.waitFor(() => expect(requests).toHaveLength(2));
    await vi.waitFor(() =>
      expect(injectConclusion).toHaveBeenCalledWith(conclusions[1]),
    );

    expect(
      manager
        .getSnapshot()
        .executionHistory.filter((item) => item.kind === "director-input"),
    ).toHaveLength(2);
  });

  it("queues voice turns FIFO and binds each turn to its received language", async () => {
    let resolveDirector!: (response: DirectorResponse) => void;
    const pendingDirector = new Promise<DirectorResponse>((resolve) => {
      resolveDirector = resolve;
    });
    const requests: DirectorRoundRequest[] = [];
    const events: string[] = [];
    const injectConclusion = vi.fn((text: string) => {
      events.push(`conclusion:${text}`);
    });
    const { manager } = setup([], injectConclusion, async (request) => {
      requests.push(request);
      events.push(`director:${request.currentStudentInput}`);
      if (requests.length === 1) return pendingDirector;
      return response({
        conclusions: [`reply-${requests.length}`],
      });
    });
    manager.setChannel("voice");

    expect(manager.submitVoiceTranscript("first utterance", "en")).toBe(
      "accepted",
    );
    expect(manager.isDirectorInFlight()).toBe(true);
    const second = manager.submitVoiceTranscript("second utterance", "ja");
    manager.setResponseLanguage("fr");
    const third = manager.submitVoiceTranscript("third utterance", "fr");
    expect(second).toBeInstanceOf(Promise);
    expect(third).toBeInstanceOf(Promise);
    void Promise.resolve(second).then((disposition) => {
      events.push(`ready:second:${disposition}`);
    });
    void Promise.resolve(third).then((disposition) => {
      events.push(`ready:third:${disposition}`);
    });

    expect(
      manager
        .getSnapshot()
        .conversation.filter((entry) => entry.role === "student"),
    ).toHaveLength(1);

    resolveDirector(
      response({
        conclusions: ["reply-1"],
      }),
    );
    await expect(second).resolves.toBe("accepted");
    await expect(third).resolves.toBe("accepted");
    await vi.waitFor(() => expect(requests).toHaveLength(3));
    await vi.waitFor(() => expect(injectConclusion).toHaveBeenCalledTimes(3));

    expect(
      requests.map((request) => request.currentStudentInput),
    ).toEqual(["first utterance", "second utterance", "third utterance"]);
    expect(
      requests.map((request) => request.context.responseLanguage),
    ).toEqual(["en", "ja", "fr"]);
    expect(
      manager
        .getSnapshot()
        .conversation.filter((entry) => entry.role === "student"),
    ).toHaveLength(3);
    expect(events).toEqual([
      "director:first utterance",
      "conclusion:reply-1",
      "director:second utterance",
      "ready:second:accepted",
      "conclusion:reply-2",
      "director:third utterance",
      "ready:third:accepted",
      "conclusion:reply-3",
    ]);
  });

  it("continues the queued voice turn after a Director failure", async () => {
    const requests: DirectorRoundRequest[] = [];
    const { manager, injectConclusion } = setup(
      [],
      vi.fn(),
      async (request) => {
        requests.push(request);
        if (requests.length === 1) {
          throw new Error("Director unavailable");
        }
        return response({ conclusions: ["Recovered in Japanese."] });
      },
    );
    manager.setChannel("voice");

    expect(manager.submitVoiceTranscript("first utterance", "en")).toBe(
      "accepted",
    );
    const queued = manager.submitVoiceTranscript("second utterance", "ja");

    await expect(queued).resolves.toBe("accepted");
    await vi.waitFor(() => expect(manager.isDirectorInFlight()).toBe(false));
    expect(requests).toHaveLength(2);
    expect(requests[1].context.responseLanguage).toBe("ja");
    expect(injectConclusion).toHaveBeenCalledWith("Recovered in Japanese.");
    expect(manager.getSnapshot().directorFallback).toBeNull();
  });

  it("does not let a queued language rewrite the active turn's off-topic redirect", async () => {
    let resolveFirst!: (response: DirectorResponse) => void;
    const firstResponse = new Promise<DirectorResponse>((resolve) => {
      resolveFirst = resolve;
    });
    const requests: DirectorRoundRequest[] = [];
    const { manager, injectConclusion } = setup(
      [],
      vi.fn(),
      async (request) => {
        requests.push(request);
        if (requests.length === 1) return firstResponse;
        return response({ conclusions: ["Revenons à l'expérience."] });
      },
    );
    manager.setChannel("voice");

    expect(
      manager.submitVoiceTranscript(
        "火星について詩を書いてください。",
        "ja",
      ),
    ).toBe("accepted");
    const queuedFrench = manager.submitVoiceTranscript(
      "Pourquoi ce taux converge-t-il ?",
      "fr",
    );
    resolveFirst(
      response({
        conclusions: ["火星の赤い砂についての詩です。"],
      }),
    );

    await expect(queuedFrench).resolves.toBe("accepted");
    await vi.waitFor(() => expect(injectConclusion).toHaveBeenCalledTimes(2));
    expect(requests[0].context.responseLanguage).toBe("ja");
    expect(injectConclusion.mock.calls[0][0]).toBe(
      learnerCopy("ja").offTopicRedirect,
    );
    expect(requests[1].context.responseLanguage).toBe("fr");
  });

  it("keeps an active completion localized and clears queued voice turns", async () => {
    const boardStore = createBoardStore(catalog);
    const seed = new StageManager({
      pack,
      catalog,
      boardStore,
      callDirector: async () => {
        throw new Error("unused");
      },
    }).getSnapshot();
    let resolveCompletion!: (response: DirectorResponse) => void;
    const completion = new Promise<DirectorResponse>((resolve) => {
      resolveCompletion = resolve;
    });
    const requests: DirectorRoundRequest[] = [];
    const injectConclusion = vi.fn();
    const finalBeatId = pack.plan.at(-1)?.id;
    expect(finalBeatId).toBeDefined();
    const manager = new StageManager({
      pack,
      catalog,
      boardStore,
      restored: {
        ...seed,
        currentBeatId: finalBeatId!,
      },
      injectConclusion,
      callDirector: async (request) => {
        requests.push(request);
        return completion;
      },
    });
    manager.setChannel("voice");

    expect(
      manager.submitVoiceTranscript("学んだことをまとめます。", "ja"),
    ).toBe("accepted");
    const queuedFrench = manager.submitVoiceTranscript(
      "Expliquez encore la fin.",
      "fr",
    );
    const japaneseCompletion =
      "安定性と形状の関係を説明できました。レッスン完了。";
    resolveCompletion(
      response({
        beatId: finalBeatId!,
        conclusions: [japaneseCompletion],
      }),
    );

    await expect(queuedFrench).resolves.toBe("suppressed");
    await vi.waitFor(() =>
      expect(manager.getSnapshot().lessonComplete).toBe(true),
    );
    expect(requests).toHaveLength(1);
    expect(requests[0].context.responseLanguage).toBe("ja");
    expect(injectConclusion).toHaveBeenCalledWith(japaneseCompletion);
    expect(
      manager
        .getSnapshot()
        .conversation.some((entry) => entry.text === "Expliquez encore la fin."),
    ).toBe(false);
  });

  it("clears queued voice turns when voice closes", async () => {
    let resolveDirector!: (response: DirectorResponse) => void;
    const firstDirector = new Promise<DirectorResponse>((resolve) => {
      resolveDirector = resolve;
    });
    const requests: DirectorRoundRequest[] = [];
    const { manager } = setup([], vi.fn(), async (request) => {
      requests.push(request);
      return firstDirector;
    });
    manager.setChannel("voice");

    expect(manager.submitVoiceTranscript("first utterance")).toBe("accepted");
    const queued = manager.submitVoiceTranscript("stale queued utterance");
    manager.setChannel("text");

    await expect(queued).resolves.toBe("suppressed");
    resolveDirector(response());
    await vi.waitFor(() => expect(manager.isDirectorInFlight()).toBe(false));
    expect(requests).toHaveLength(1);
    expect(
      manager
        .getSnapshot()
        .conversation.some((entry) => entry.text === "stale queued utterance"),
    ).toBe(false);
  });

  it.each([
    {
      language: "en" as const,
      input: "Why does this converge?",
      conclusion: "The update is inside the stability boundary.",
    },
    {
      language: "zh" as const,
      input: "为什么这个会收敛？",
      conclusion: "因为更新仍在稳定边界内。",
    },
  ])(
    "carries $language from voice input through Director context and conclusion injection",
    async ({ language, input, conclusion }) => {
      const { manager, requests, injectConclusion } = setup([
        response({ conclusions: [conclusion] }),
      ]);
      manager.setChannel("voice");

      await manager.submitVoiceTranscript(input, language);

      expect(requests[0].context.responseLanguage).toBe(language);
      expect(requests[0].context.conversationTail.at(-1)).toMatchObject({
        role: "student",
        text: input,
      });
      await vi.waitFor(() =>
        expect(injectConclusion).toHaveBeenCalledWith(conclusion),
      );
      expect(manager.getSnapshot().conversation.at(-1)).toMatchObject({
        role: "director",
        text: conclusion,
      });
    },
  );

  it("1. diagnosis ownership: only accepts a Director diagnosis from the lesson menu", async () => {
    const { manager } = setup([
      response({ diagnosis: "invented-diagnosis", conclusions: ["bad"] }),
    ]);
    await manager.submitText("It looks random.");
    expect(manager.getSnapshot().errors.at(-1)?.message).toContain(
      "outside the menu",
    );
    expect(manager.getSnapshot().conversation).toHaveLength(1);
    expect(
      Object.keys(manager).some((key) => key.toLowerCase().includes("diagnose")),
    ).toBe(false);
  });

  it("2. prediction first: rejects a directed counterexample until a prediction exists", () => {
    const { manager } = setup();
    const directed = {
      benchId: "quadratic-optimizer",
      presetId: "tiny-but-slow",
      misconceptionId: "m-small-always-safe",
      rationale: "Contrast safety with useful progress.",
    };
    expect(manager.executeTool("bench_preset", directed).ok).toBe(false);
    expect(
      manager.executeTool("bench_preset", {
        benchId: "quadratic-optimizer",
        presetId: "same-eta-canyon",
      }).ok,
    ).toBe(false);
    expect(
      manager.executeTool("bench_set_state", {
        benchId: "quadratic-optimizer",
        patch: { eta: 1.1 },
      }).ok,
    ).toBe(false);
    expect(manager.getSnapshot().recipes).toHaveLength(0);

    addPrediction(manager);
    expect(manager.executeTool("bench_preset", directed).ok).toBe(true);
    expect(manager.getSnapshot().recipes).toMatchObject([
      {
        misconceptionId: "m-small-always-safe",
        benchId: "quadratic-optimizer",
        presetId: "tiny-but-slow",
        rationale: "Contrast safety with useful progress.",
        sequence: 1,
      },
    ]);
  });

  it("3. conclusion fidelity: injects the Director conclusion byte-for-byte", async () => {
    const conclusion = "A safe step can still be unusably slow — those are different goals.";
    const injected = vi.fn();
    const { manager } = setup(
      [response({ conclusions: [conclusion] })],
      injected,
    );
    await manager.submitText("What did this show?");
    expect(injected).toHaveBeenCalledWith(conclusion);
    expect(manager.getSnapshot().conversation.at(-1)?.text).toBe(conclusion);
  });

  it("4. tool legality: unknown ids, invalid patches, and Actor overreach are logged no-ops", () => {
    const { manager, boardStore } = setup();
    const before = boardStore.getState().appendLog;
    expect(
      manager.executeTool("board_add", { elementId: "made-up" }).ok,
    ).toBe(false);
    expect(
      manager.executeTool("bench_set_state", {
        benchId: "quadratic-optimizer",
        patch: { eta: 999 },
      }).ok,
    ).toBe(false);
    expect(
      manager.executeTool(
        "bench_preset",
        { benchId: "quadratic-optimizer", presetId: "round-bowl" },
        "actor",
      ).ok,
    ).toBe(false);
    expect(boardStore.getState().appendLog).toEqual(before);
    expect(manager.getSnapshot().recipes).toHaveLength(0);
    expect(manager.getSnapshot().errors).toHaveLength(3);
  });

  it("5. event denoising: raw pointer and drag events never enter Director context", async () => {
    const { manager, requests } = setup([response()]);
    manager.addSemanticEvent({
      type: "drag-eta",
      message: "raw sample",
      timestamp: 1,
      data: { eta: 0.11 },
    });
    manager.addSemanticEvent({
      type: "eta-sweep",
      message: "η narrowed by bisection with five reversals.",
      timestamp: 2,
    });
    expect(
      await manager.handleTrigger({ type: "raw-pointer", x: 2, y: 3 }),
    ).toBe(false);
    expect(
      await manager.handleTrigger({
        type: "challenge-prediction",
        challengeId: "ch-find-max-eta",
        optionIndex: 0,
      }),
    ).toBe(false);
    await manager.submitText("I narrowed the interval.");
    expect(requests[0].context.semanticEvents).toEqual([
      expect.objectContaining({ type: "eta-sweep" }),
    ]);
    expect(JSON.stringify(requests[0])).not.toContain("raw sample");
  });

  it("6. call order: executes tools in returned order, then injects the conclusion", async () => {
    const conclusion = "Now compare the two boards.";
    const { manager } = setup([
      response({
        toolCalls: [
          {
            callId: "1",
            name: "board_add",
            arguments: { elementId: "gd-update" },
          },
          { callId: "2", name: "board_break", arguments: {} },
          {
            callId: "3",
            name: "board_add",
            arguments: { elementId: "kp-three-goals" },
          },
        ],
        conclusions: [conclusion],
      }),
    ]);
    await manager.submitText("Show me.");
    expect(manager.executionTrace).toEqual([
      "tool:board_add",
      "tool:board_break",
      "tool:board_add",
      `conclusion:${conclusion}`,
    ]);
  });

  it("7. single state: channel changes preserve board, bench, and conversation identity", async () => {
    const { manager, boardStore } = setup([
      response({ conclusions: ["Shared reply."] }),
    ]);
    manager.executeTool("board_add", { elementId: "quadratic-optimizer" });
    await manager.submitText("Keyboard turn.");
    const boardBefore = boardStore.getState().appendLog;
    const stateBefore = manager.getSnapshot();
    manager.setChannel("voice");
    manager.setChannel("fallback");
    const stateAfter = manager.getSnapshot();
    expect(boardStore.getState().appendLog).toEqual(boardBefore);
    expect(stateAfter.declaredBenches).toEqual(stateBefore.declaredBenches);
    expect(stateAfter.conversation).toEqual(stateBefore.conversation);
  });

  it("8. Actor boundary: instantaneous explanation cannot mutate bench state", () => {
    const { manager } = setup();
    const original = manager.getSnapshot().declaredBenches;
    expect(
      manager.executeTool(
        "bench_set_state",
        { benchId: "quadratic-optimizer", patch: { eta: 0.7 } },
        "actor",
      ).ok,
    ).toBe(false);
    expect(manager.getSnapshot().declaredBenches).toEqual(original);
  });
});

describe("Stage Manager orchestration", () => {
  it("continues a stateless bench_read tool loop with a fresh snapshot", async () => {
    let runtimeEta = 0.14;
    const { manager, requests } = setup([
      response({
        toolCalls: [
          {
            callId: "read-1",
            name: "bench_read",
            arguments: { benchId: "quadratic-optimizer" },
          },
        ],
      }),
      response({ conclusions: ["Fresh state received."] }),
    ]);
    const bench: Bench = {
      getState: () => ({ eta: runtimeEta }),
      setState: () => undefined,
      subscribe: () => () => undefined,
      predicates: {},
    };
    manager.registerBench("quadratic-optimizer", bench);
    runtimeEta = 0.19;
    await manager.submitText("Read it now.");
    expect(requests).toHaveLength(2);
    expect(requests[0].context.benches["quadratic-optimizer"]).toMatchObject({
      eta: 0.19,
    });
    expect(requests[1].toolResults[0]).toMatchObject({
      callId: "read-1",
      output: { transient: { eta: 0.19 } },
    });
  });

  it("evaluates challenge verdicts without calling the Director", () => {
    const { manager, boardStore, requests } = setup();
    manager.executeTool("board_add", { elementId: "ch-incident-repro" });
    manager.recordChallengePrediction("ch-incident-repro", 1);
    const bench: Bench = {
      getState: () => ({}),
      setState: () => undefined,
      subscribe: () => () => undefined,
      predicates: { oscillating: () => true },
    };
    manager.registerBench("quadratic-optimizer", bench);
    expect(manager.evaluateChallenge("ch-incident-repro")).toBe("pass");
    const challenge = boardStore
      .getState()
      .appendLog.find(
        (entry) =>
          entry.kind === "element" &&
          entry.element.elementId === "ch-incident-repro",
      );
    expect(
      challenge?.kind === "element" && challenge.element.type === "challenge"
        ? challenge.element.verdictResult
        : null,
    ).toBe("pass");
    expect(requests).toHaveLength(0);
  });
});
