# SPEC — Lesson Pack
>
> **Definition of this document: the content and implementation specification for the course lesson plan, the asset library, and the components they reference.**
>
> This document defines the **lesson plan** and **asset library** submitted by a course author, as well as the component contract that Figures/Benches must obey.

## 1. Definition and Boundaries

A lesson pack is pure data, human-written and committed alongside the code. It consists of two parts:

| Logical part | Fields | Definition |
|---|---|---|
| Lesson plan | `brief`, `plan` | What the class is to teach, and the default beats by which it advances |
| Asset library | `assets`, `figures`, `benches`, `misconceptions` | Validated material that lesson-plan actions and branches may reference |

To shorten reference paths, v1 still uses a flat serialization, with no extra `lesson` or `library` nesting. A lesson pack must not carry
HTML, JavaScript, SVG, React code, free coordinates, or layout dimensions; figures and benches hold only references to trusted
React components inside the repository.

```ts
type LessonPack = {
  id: string
  meta: {
    title: string
    source: string
    subject: string
  }

  // Lesson plan
  brief: Brief
  plan: Beat[]

  // Asset library
  assets: AssetLibrary
  figures: FigureRef[]
  benches: BenchRef[]
  misconceptions: Misconception[]
}
```

## 2. Lesson Plan

### 2.1 `brief` — The Class Knowledge Briefing

`brief` holds the knowledge and instructions that can be determined before class starts. For runtime reading and injection see [`roles.md`](./roles.md).

```ts
type Brief = {
  coreIdea: string
  notation: Array<{
    symbol: string
    means: string
    from: string
  }>
  benchGuide: string
  boundaries: string
}
```

- `coreIdea`: state the core concept in a single paragraph suitable for teaching.
- `notation`: the symbols the textbook uses, their meanings, and their sources.
- `benchGuide`: what can be manipulated on this lesson's bench and the observable results.
- `boundaries`: explanation boundaries specific to this lesson; global Actor/Director behavior boundaries are not restated in the lesson pack.
- The teaching route does not get a separate `brief.arc`; it is derived from `plan.map(beat => beat.goal)`, avoiding drift between two copies of the route.

### 2.2 `plan` — The Lesson-Plan Mainline

```ts
type Beat = {
  id: string
  goal: string
  actions: PlannedAction[]
  actorCue: string
  advance: string
  branches?: Array<{
    on: string
    misconceptionId?: string
    then?: PlannedAction[]
  }>
}

type PlannedAction =
  | { do: 'add'; id: string }
  | { do: 'preset'; benchId: string; presetId: string }
```

- `goal`: the observable state the student should reach by the end of this beat.
- `actions`: the actions executed in order by default; they may reference only this lesson pack's asset library.
- `actorCue`: a one-line hint on how the Actor should carry this beat — not pre-written dialogue.
- `advance`: the natural-language condition by which the Director decides whether to advance.
- `branches[].on`: the natural-language condition by which the Director decides whether to enter the branch.
- Branches reference misconceptions only by `misconceptionId`; they do not copy counterexample content.

For beat execution and Director responsibilities see [`roles.md`](./roles.md); for the demo cold-open exception see
[`demo-opening.md`](./demo-opening.md).

## 3. Asset Library

Every item in the asset library must have a stable id. The lesson plan holds only references; it does not inline-copy assets.

### 3.1 `assets` — Whiteboard Text Assets

```ts
type AssetLibrary = {
  formulas: Array<{
    id: string
    latex: string
    label: string
    note?: string
  }>
  notes: Array<{
    id: string
    role: 'keypoint' | 'takeaway'
    text: string
  }>
  challenges: Array<{
    id: string
    benchId: string
    task: string
    prediction: {
      stem: string
      options: Array<{
        text: string
        misconceptionId: string | null
      }>
    }
    verdict: {
      predicateId: string
      description: string
    }
  }>
}
```

`keypoint` and `takeaway` share the `note` data structure, with `role` determining the whiteboard style.

`challenge` is the only assessment asset, and it is three-part:

1. **Predict** — the student clicks one of `prediction.options`, and the choice is recorded on selection;
2. **Experiment** — the student works on the bench referenced by `benchId` according to `task`;
3. **Verdict** — the Stage Manager evaluates the predicate referenced by `verdict.predicateId` against that bench's state,
   and the verdict is displayed on the same card as the student's prediction.

Constraints: exactly one option in `prediction.options` is correct, and its `misconceptionId` is `null`; every wrong
option must reference an existing misconception — which is why a prediction click is a zero-LLM, deterministic diagnostic cue. `benchId` must
point to a Bench that exists within this lesson pack; `predicateId` must be resolvable from that Bench component's `predicates` table
(see §3.5). `verdict.description` states the verdict criterion in plain language and is displayed together with the verdict.

### 3.2 `figures` — Static Figure References

```ts
type FigureRef = {
  id: string
  component: FigureComponent
  props?: unknown
  caption?: string
}
```

`component` must resolve to a trusted component in `lib/figures/`. `props` may only contain a small number of content parameters validated by the component's schema;
it must not be used to describe an entire figure, pass coordinates, or inject markup.

### 3.3 `benches` — Interactive Bench References

```ts
type BenchRef = {
  id: string
  component: BenchComponent
  initialState: unknown
  presets: Array<{
    id: string
    label: string
    patch: unknown
    purpose: string
  }>
}
```

`component` must resolve to a trusted component in `lib/benches/`. `initialState` and every `preset.patch`
must pass that component's schema; `purpose` states the observable pedagogical result the preset is meant to produce.

### 3.4 `misconceptions` — Misconceptions and Directed Counterexamples

```ts
type Misconception = {
  id: string
  claim: string
  cues: string[]
  counter: {
    benchId: string
    presetId: string
    whatToWatch: string
  }
}
```

- `claim` expresses the mistaken belief in the voice a student might actually use.
- `cues` records only the observable cues for this misconception.
- `counter` must reference a bench and preset that exist within this lesson pack.

### 3.5 Figure and Bench Component Contracts

Figures and Benches must both be trusted React components inside the repository. SVG files, SVG strings, inline
`<svg>`, and SVG JSX are forbidden; when drawing is needed, use a React-managed Canvas or DOM/CSS.

| | Figure | Bench |
|---|---|---|
| Internal state | None, pure `props → render` | Yes |
| AI capabilities | Highlight stable part ids | `set_state` / `preset` / `read` |
| Student capabilities | Watch | Drag, try, break |
| Provides information to the summarizer | No | Yes |
| Directory | `lib/figures/` | `lib/benches/` |

If the AI needs to read state back from a component, that component must be defined as a Bench; otherwise define it as a Figure. A Bench must not generate
whiteboard elements on its own, and a Figure must not read a Bench's live state.

Figure implementation rules:

- One figure corresponds to one React component; do not build a general-purpose expression-charting DSL, and do not put drawing coordinates into the lesson pack.
- Figures and Benches share the underlying math and scale modules; they must not each implement the same formula.
- Text inside a figure uses only axis labels, symbols, and tick marks; explanatory language goes in lesson-pack notes.
- Every pedagogically meaningful internal part provides a stable id; highlighting is props-driven, and direct DOM manipulation is forbidden.

The shared Bench contract:

```ts
type Bench = {
  getState(): unknown
  setState(patch: unknown): void
  subscribe(listener: (event: BenchEvent) => void): () => void
  predicates: Record<string, (state: unknown) => boolean>
}
```

Predicates in the `predicates` table receive only bench state, never extra parameters; verdicts that need parameters such as a step budget or tolerance
are defined inside the component as distinct predicate ids with those parameters frozen in (e.g. `converged-within-40`), and the lesson pack references only those
frozen ids.

Runtime degradation:

- An invalid component reference, state, preset, misconception reference, or action reference becomes an honest fallback card, and the error is logged.
- When KaTeX rendering fails, the formula card degrades to plain text.

## 4. Identifier and Reference Rules

1. `plan[].id` is unique within the lesson pack.
2. Every asset id that can be referenced by `board_add` is globally unique within the lesson pack.
3. `benches[].id` is unique within the lesson pack; `presets[].id` is unique within a given Bench.
4. `misconceptions[].id` is unique within the lesson pack.
5. `PlannedAction.add.id` must point to an item that exists in `assets`, `figures`, or `benches`.
6. `PlannedAction.preset` must point to an existing Bench and one of its presets.
7. References from challenges, branches, and misconception counters must all be closed; they must not form dead ends.
8. `challenges[].benchId` must point to a Bench that exists within this lesson pack; `verdict.predicateId` must be resolvable from
   that Bench component's `predicates` table.

## 5. Lesson-Pack Acceptance

Before a lesson pack enters the runtime, it must pass the following purely local checks:

1. Top-level fields are complete, `plan` is non-empty, and every id required to be unique has no collisions.
2. Every Figure/Bench `component` resolves from the corresponding registry.
3. Figure `props`, Bench `initialState`, and `preset.patch` all pass the corresponding component schema.
4. Among each challenge's prediction options, exactly one correct option uses `null`, and every wrong option references an existing
   `misconceptionId`; `benchId` resolves to a Bench within this lesson pack, and `verdict.predicateId` resolves from that
   Bench component's predicate table.
5. Every branch's `misconceptionId` exists.
6. Every misconception counter resolves to an existing Bench preset.
7. Every `PlannedAction` reference resolves.
8. Every `formula.latex` renders through KaTeX.
9. Registered Figure/Bench components import no `.svg` files and contain no SVG strings, `<svg>` elements, or SVG JSX.

The lesson-pack contract does not define whiteboard layout, model prompts, or event triggering.
