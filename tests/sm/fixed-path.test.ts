import { describe, expect, it } from "vitest";

import lessonPackJson from "@/content/lessons/ml-optimization.lesson-pack.json";
import type { Bench } from "@/lib/benches/contract";
import { buildBoardCatalog } from "@/lib/board/catalog";
import { createBoardStore } from "@/lib/board/store";
import type {
  DirectorResponse,
  DirectorRoundRequest,
} from "@/lib/director/types";
import { lessonPackSchema } from "@/lib/lesson/types";
import { StageManager } from "@/lib/sm/stage-manager";

const pack = lessonPackSchema.parse(lessonPackJson);

describe("SPEC §8.2 fixed text path", () => {
  it("runs prediction → overturn → strategy cue → assertion → canyon → pure verdict → recipe", async () => {
    const catalog = buildBoardCatalog(pack);
    const board = createBoardStore(catalog);
    const requests: DirectorRoundRequest[] = [];
    const script: DirectorResponse[] = [
      {
        beatId: "beat-multiplier-stability",
        toolCalls: [],
        conclusions: [
          "Your reversals narrowed the boundary like a bisection search.",
        ],
      },
      {
        beatId: "beat-condition-number",
        toolCalls: [],
        conclusions: ["Let's test that claim on a different geometry."],
        confirmedPrediction: "small learning rates are always safe",
        diagnosis: "m-small-always-safe",
      },
      {
        beatId: "beat-condition-number",
        toolCalls: [
          {
            callId: "canyon",
            name: "bench_preset",
            arguments: {
              benchId: "quadratic-optimizer",
              presetId: "tiny-but-slow",
              misconceptionId: "m-small-always-safe",
              rationale:
                "The run stays stable while the flat direction makes negligible progress.",
            },
          },
          {
            callId: "challenge",
            name: "board_add",
            arguments: { elementId: "ch-canyon-wall" },
          },
        ],
        conclusions: [
          "Smaller can prevent divergence without making optimization efficient.",
        ],
      },
    ];
    const callDirector = async (request: DirectorRoundRequest) => {
      requests.push(request);
      const next = script.shift();
      if (!next) throw new Error("script exhausted");
      return next;
    };
    let clock = 1_000;
    const manager = new StageManager({
      pack,
      catalog,
      boardStore: board,
      callDirector,
      now: () => ++clock,
    });

    let runtime = {
      ...(pack.benches[0].initialState as Record<string, unknown>),
      lossHistory: [10, 12, 18, 30],
      trajectory: [
        [1, 0],
        [-1.2, 0],
        [1.5, 0],
        [-2, 0],
      ],
      everDiverged: false,
    };
    const bench: Bench = {
      getState: () => runtime,
      setState: (patch) => {
        runtime = { ...runtime, ...(patch as Record<string, unknown>) };
      },
      subscribe: () => () => undefined,
      predicates: {
        "converged-near-critical": () => false,
        "converged-within": () => true,
      },
    };
    manager.registerBench("quadratic-optimizer", bench);

    // 1. Prediction and experiment share the real board/store.
    manager.executeTool("board_add", { elementId: "quadratic-optimizer" });
    manager.executeTool("board_add", { elementId: "ch-find-max-eta" });
    manager.recordChallengePrediction("ch-find-max-eta", 0);
    const predictionTime = manager.getSnapshot().predictions[0].timestamp;

    // 2. η=1.1 deterministically overturns the challenge prediction.
    expect(
      manager.executeTool("bench_set_state", {
        benchId: "quadratic-optimizer",
        patch: { eta: 1.1 },
      }).ok,
    ).toBe(true);
    expect(manager.evaluateChallenge("ch-find-max-eta")).toBe("fail");

    // 3. Only the semantic strategy cue is forwarded.
    manager.addSemanticEvent({
      type: "eta-sweep",
      message: "η was tried randomly from 0.5 to 1.1.",
      timestamp: ++clock,
    });
    manager.addSemanticEvent({
      type: "eta-sweep",
      message:
        "η narrowed from 0.8 to 1.0 with seven reversals near the boundary.",
      timestamp: ++clock,
    });
    await manager.submitText("I started using bisection.");
    expect(
      requests[0].context.semanticEvents.map((event) => event.message),
    ).toContain(
      "η narrowed from 0.8 to 1.0 with seven reversals near the boundary.",
    );

    // 4. A typed assertion is a prediction only after Director confirmation.
    await manager.submitText("small learning rates are always safe");
    const assertion = manager
      .getSnapshot()
      .predictions.find((record) => record.source === "assertion");
    expect(assertion?.text).toBe("small learning rates are always safe");
    expect(manager.getSnapshot().recipes).toHaveLength(0);

    // 5. The directed canyon counterexample occurs on the subsequent trigger.
    await manager.handleTrigger({
      type: "bench-outcome",
      benchId: "quadratic-optimizer",
      outcome: "prediction-confirmed",
    });
    const recipe = manager.getSnapshot().recipes[0];
    expect(recipe.timestamp).toBeGreaterThan(assertion?.timestamp ?? Infinity);
    expect(recipe.timestamp).toBeGreaterThan(predictionTime);
    expect(recipe).toMatchObject({
      misconceptionId: "m-small-always-safe",
      benchId: "quadratic-optimizer",
      presetId: "tiny-but-slow",
      rationale:
        "The run stays stable while the flat direction makes negligible progress.",
      sequence: 1,
    });

    // 6–7. The challenge verdict is pure code and the evidence is consistent.
    const callsBeforeVerdict = requests.length;
    manager.recordChallengePrediction("ch-canyon-wall", 1);
    expect(manager.evaluateChallenge("ch-canyon-wall")).toBe("pass");
    expect(requests).toHaveLength(callsBeforeVerdict);
    expect(manager.getSnapshot().declaredBenches["quadratic-optimizer"]).toMatchObject(
      { eta: 0.02, lambda: [12, 0.6] },
    );
  });
});
