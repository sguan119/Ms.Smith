# SPEC — Whiteboard

> **Document definition:** This file is the authoritative implementation specification for the whiteboard system. It defines the mental model of the whiteboard as the primary class interface, the append-only layout rules, the element and state model, the AI's semantic commands, the interaction mechanisms, the persistence scheme, and the testable invariants.
> This document is used together with `lesson-pack.spec.md` and supersedes `design/WIREFRAME.md`. The
> R1–R7 rules below are the authoritative rules for whiteboard layout.

The whiteboard is the **primary interface** of the class, not the entire interface of the product. Teacher notes, formulas, challenges,
figures, and the live bench all live on the whiteboard; the course entry point, input and status controls, error messages, and read-only
evidence views may live in the class shell outside the whiteboard. The shared browser class store is the single source of truth; the AI can
directly manipulate the whiteboard and the benches within it only through semantic tools, while views outside the whiteboard may only read
validated class state.

---

## 1. Mental Model: A Push-Pull Blackboard

It is not an infinite canvas, nor a slide deck, but a **push-pull blackboard**: a series of viewport-sized boards, each of which
is a two-column interface, filled in streaming order as the class proceeds. When a board is full (or the topic changes), it
slides away and a clean new board slides in — just as a lecturer pushes a full blackboard up and pulls down a blank one. Old boards are
kept and can be browsed at any time, and are never erased.

The AI issues only *semantic* commands ("add this note", "highlight step 3", "switch to a new board"); the deterministic layout engine
decides positions. The AI does not read or set coordinates (§6).

---

## 2. The One Iron Law: Append-Only

**A placed element never moves.** Once the layout engine commits an element to a position, no operation — whether a subsequent element,
a highlight, or an expansion — may change its position on the current board.

Every corollary that follows from this is critical:

- The whiteboard **can only grow by appending**. When new content arrives, there must be no reflow, no backfilling of the previous column, and no rebalancing of the two columns.
- **Erasing is only for correcting mistakes** (§9). The AI may remove an element it just added in order to *fix an error*; but it must never clear, rearrange, or delete the whiteboard to make
  room. When space runs out, switch boards (§5) — never delete content.
- **Changes to a live bench's internal state do not count as movement** — the ball sliding along the loss curve is the bench animating inside its already committed rectangle. The rectangle itself stays fixed; how the pixels inside it change is the bench's own responsibility (§4).

---

## 3. Whiteboard Element Types

There are six renderable element types. This is a closed set; the AI cannot invent new elements, only place one of these. The first four
are textual forms (`assets` in the lesson pack), and the last two reference components (`figures` / `benches` in the lesson pack).
This set describes only elements inside the whiteboard; navigation, status controls, and the read-only evidence drawer in the class shell are
not whiteboard elements and must not participate in whiteboard layout, append, or erase semantics.

**Every element is exactly one column wide.** There are no cross-column elements — the whiteboard is a uniform two-column grid, and each element occupies
one cell. Width is fixed; only height needs to be determined before placement.

| Type | Source | Height | Can the student interact? | Notes |
|---|---|---|---|---|
| `note` | `assets.notes` (`role: 'keypoint'`) | Measured once | No | A written key point on the whiteboard |
| `formula` | `assets.formulas` | Measured once | No | Rendered with KaTeX |
| `challenge` | `assets.challenges` | Measured once | **Yes** — first click a prediction, then work on the target bench | Three-part assessment card: predict → experiment → predicate verdict (see lesson-pack §3.1); wrong prediction options carry a `misconceptionId`, and the verdict is shown on the same card as the prediction |
| `takeaway` | `assets.notes` (`role: 'takeaway'`) | Measured once | No | Summary/closing card with a distinct visual style |
| `figure` | `figures[]` | `columnWidth / aspect` | Highlight only | A fixed React figure; internal parts can be highlighted individually |
| `bench` | `benches[]` | `columnWidth / aspect` | **Yes** — drag, run, break | A live apparatus; the only stateful element |

`highlight` is **not** an element type (the early `arrow-highlight` from the old execution plan has been removed). A highlight is a
decoration applied to an existing element or one of its internal parts (§7).

Height is obtained differently for different forms, and this affects determinism (§5):

- **figure / bench** → height is `columnWidth / aspect`; use `expand` for full-size viewing (§8).
- **Text cards** → height is measured once at placement and then frozen; it must not be re-measured or grown.
- The height measured when a **challenge card** is placed already includes the reserved verdict area; prediction clicks and predicate verdicts only fill
  the reserved area and must not grow the card (§2, the append-only iron law).

---

## 4. State Ownership: Declarative Store and Transient Components

The whiteboard JSON is the single source of truth. State is strictly split into declarative state and state transient to the bench:

| | Storage location | Examples | Writer | Frequency |
|---|---|---|---|---|
| **Declarative state** | Whiteboard store (Zustand) | Current board, element list and order, each element's ref/props, the bench's *mounted preset id and declared parameters* (η, terrain), current highlight | AI (via commands) + the student's structural actions | Low |
| **Transient state** | Inside the bench component | Ball position, current step index, animation frames, drag in progress | The bench's own render loop | Every frame |

Rules:

- **The store holds declarations, not frames.** `bench_set_state`/`bench_preset` write declarative parameters into the store;
  the bench component reads those parameters and *runs* the simulation internally.
- **`bench_read` merges both kinds of state** and returns a snapshot, including the live ball position that never entered the store.
- **Raw interaction data goes to the summarizer, not the store.** A single drag produces a high-frequency raw data stream; each bench's
  own summarizer (pure rules, zero LLM) debounces it and generalizes it into semantic events ("changed direction seven times
  near 1.0"), and only *those* events enter the store / conversation context. The whiteboard store never receives
  raw pointer events.

Only declarative state is snapshotted to localStorage (§10); after a page reload, the bench rebuilds transient state from its declared
parameters.

---

## 5. Layout Engine

The layout engine is a pure function. Given an ordered list containing each element's placeholder size, it deterministically produces
placements and board assignments — identical input necessarily produces identical output, and the computation does not depend on the DOM (only text-card heights need to be measured, and the measurement
result is passed into the function as input).

```ts
// Conceptual model of the entire engine
type Box = { id: string; height: number }   // width is always one column; height is derived from the aspect ratio or measured
type Placement = {
  id: string
  board: number
  column: 'left' | 'right'
  top: number
  height: number
}
function pack(boxes: Box[], boardHeight: number, elementGap: number): Placement[]
```

### Sequential Column Flow (Newspaper Flow / Column-Major)

Each board has a left and a right column. Elements are placed strictly in arrival order:

- Start at the top of the left column and append elements downward, preserving `elementGap` between adjacent elements;
- When the next element cannot fit entirely in the left column's remaining space, switch to the top of the right column;
- After switching to the right column, never go back or backfill the left column;
- When the next element cannot fit entirely in the right column's remaining space, create a new board and continue from the top of the new board's left column.

Within each column, the first element has `top = 0`; a subsequent element's `top` equals the previous element's
`top + height + elementGap`. Whitespace may remain at the bottom of the left column and must not be backfilled by later elements.

### Board-Break Triggers — Exactly Two (Rule R5)

1. **Capacity trigger**: already in the right column, and the next element cannot fit entirely in the right column's remaining space → that element starts at the top of a new board's left column.
2. **Explicit trigger**: the AI issues `board_break` (topic change).

Insufficient space in the left column triggers only a column switch, never a board break. No other condition may trigger a board break, and content must never be shrunk,
deleted, or rearranged because of insufficient space.

### Named Layout Invariants (R1–R7, Authoritative Rules)

- **R1 — Append-only placement.** A committed position is never recomputed. `pack` is monotonic: for every already placed element,
  its position in `pack(boxes[0..n])` must be a prefix of `pack(boxes[0..n+1])` unchanged.
- **R2 — No overlap.** No two placement areas may share a pixel.
- **R3 — No overflow.** Every placement area must lie entirely within its board's rectangle; nothing may be clipped.
- **R4 — Column order.** Reading the left column top to bottom and then the right column top to bottom must yield the same order as element arrival
  order.
- **R5 — Only two board-break triggers** (see above).
- **R6 — Highlights do not cross boards.** A highlight may target only an element on the *currently active board*; if the target is on a historical board, the operation is discarded
  (and logged), and the board is never switched automatically.
- **R7 — Strictly honor the placeholder size.** An element must draw exactly within its single-column rectangle — for figures/benches that is
  `columnWidth × (columnWidth / aspect)`, and for text it is the rectangle from the one-time measurement; the element must not exceed
  or grow that rectangle.

Board navigation: filled boards are kept; users can page back and forth via a thumbnail strip. The *active board* (where new elements land and where
highlights take effect) is always the newest board. Paging back to historical boards only changes the view — it never affects where the next element
lands.

---

## 6. The Semantic Command Set (the AI's Tool Interface)

The AI can *only* manipulate the whiteboard through the following commands. Command names map one-to-one onto store actions; the Director issues
commands as tool calls, and the Stage Manager executes them; the Actor's registered tools are a fixed subset of these, whose enumeration is authoritatively defined in
[`roles.md`](./roles.md) §3.2. **No command may accept coordinates,
sizes, or a board index** — placement belongs to the layout engine.

| Command | Parameters | Effect |
|---|---|---|
| `board_add` | `elementId` (an id from `assets`/`figures`/`benches`) | Append the referenced element to the active board |
| `board_highlight` | `elementId`, `part?` | Add a highlight ring to an element or to an internal part of a figure/bench |
| `board_clear_highlight` | — | Remove the current highlight |
| `bench_preset` | `benchId`, `presetId` | Apply a named, pre-tuned state |
| `bench_set_state` | `benchId`, `patch` | Apply a free parameter patch |
| `bench_read` | `benchId` | Return a merged declarative + transient state snapshot |
| `expand` | `elementId` | Lift a figure/bench into the stage overlay (§8) |
| `collapse` | `elementId` | Put it back into its original slot |
| `board_break` | — | End the active board and create a blank new one (R5.2) |
| `erase` | `elementId` | Removal used only for correcting mistakes (§9) |

`challenge_post` is not a separate command — a challenge is placed via `board_add` referencing a `challenge`
element in the lesson pack; the verdict is written by the Stage Manager into that element's reserved result area, producing no new element and moving no element.
`say` (Actor speech) is not a whiteboard command; it is sent to the Actor, not to the store.

Codex must preserve the following two properties:

- **Pass references, not content.** `board_add` accepts only an *id* pointing into the lesson pack, and must not accept inline content. A wrong id
  becomes a validated no-op and is logged.
- **No coordinates.** No command may add coordinate or size parameters. Layout must be fully encapsulated inside the layout engine.

---

## 7. Highlight Mechanism

- **Props-driven, never DOM manipulation.** The store holds the single current highlight
  `{ elementId, part? }`. Elements/figures subscribe to that state and render the emphasis themselves (e.g. a highlight ring, a bold stroke).
  No class may be added from outside the component, and its DOM must not be manipulated.
- **`part` points at an internal element of a figure or bench via a stable id**, assigned by the figure's author (e.g. `step-3`,
  `local-min`, `axis-x`). Omitting `part` highlights the whole element.
- By default **only one current highlight is allowed**; a new highlight replaces the old one. Highlighting multiple targets simultaneously is not supported in v1.
- **R6**: highlights take effect only on the active board.

---

## 8. Expand / Collapse Mechanism

During hands-on teaching beats, a bench (or an information-dense figure) can be lifted from its inline slot of roughly ¼ of the board into
the stage overlay, while the rest of the whiteboard is dimmed.

- **Use a portal; do not remount.** `expand` moves the **running** component instance into the overlay via a React portal;
  `collapse` moves it back. The component instance and its transient state must be preserved throughout the move (§4).
- **Preserve the original slot.** While a bench is expanded, its inline rectangle must still be reserved (append-only principle: the layout of subsequent elements already assumes
  it is still there). On collapse, the component instance returns to the reserved slot.
- **Only one element may be expanded at a time.** Expanding a second element first collapses the first.
- Whether an element can be expanded is a component property (`export const expandable = true`), read by the layout layer; a non-expandable
  element ignores `expand`.

---

## 9. Erase Semantics (Error Correction Only, Precisely Defined)

`erase` exists for exactly one situation: the AI placed something and immediately realized it was *wrong* (wrong card chosen, command misfired),
and needs to withdraw it. It is deliberately restricted and must never evolve into a layout tool.

Constraints:

- **Limited by recency.** `erase` may act only on the most recently added element on the active board — you can withdraw from the tail one at a time,
  but you cannot reach into the middle of the list. (Implementation: erase is a pop on the append log, not a random delete.)
- **Never to make room.** Erasing to free up space is forbidden; capacity problems are solved by switching boards (R5).
- **No holes left behind.** A removal must not produce a gap that would require reflow.
- **Not a clear.** There is simply no "clear the whiteboard" command in the system. Old boards are class history and must be persisted.

To correct a live bench value, use `bench_set_state`, not `erase`.

---

## 10. Persistence and the Demo Fallback Plan

- **Snapshot.** The declarative class store (board list, element refs/props, each bench's declared parameters, the active board
  index, experiment recipe records) is throttled and saved to localStorage as a single snapshot. Transient bench state is **not**
  snapshotted — it is rebuilt from the declared parameters on page reload (§4). After a mid-class refresh, the whiteboard is restored exactly;
  the bench reinitializes from the last declared preset/params; and the experiment recipe records are restored at the same time and remain consistent with the rebuilt
  declared state.
- **Demo mode** (`/?demo`). Loads the preset lesson pack onto a blank board, and may load a pre-cached first Director response.
  A recorded board-writing script must not be replayed; whiteboard content must be written by live tool calls from the Director/Actor
  (see [`roles.md`](./roles.md)). Demo mode only preloads the *lesson pack* and warms up the first interaction round.
- **No database, no server state.** Everything above exists only locally in the browser.

---

## 11. Out of Scope

- Anyone freely placing whiteboard elements or repositioning them by dragging (this would break the append-only principle).
- An infinite canvas, and zoom/pan on the whiteboard interface.
- The AI writing inline content (all content is pre-written in the lesson pack; the AI may only reference it).
- Multi-user/shared whiteboards and real-time synchronization.
- Sandboxed/iframe elements (there is no untrusted code — see lesson-pack §4).
- A "clear the whiteboard" or "reset the layout" feature (§9).

---

## 12. Testable Invariants (vitest)

Both the layout engine and the store are pure logic and must be unit tested. The minimum test set is as follows:

1. **Pack monotonicity (R1).** For a random command sequence, every already placed element's position in `pack(first n)` must
   be a prefix of `pack(first n+1)` unchanged — no committed position may change.
2. **No overlap / no overflow (R2, R3).** For random placeholder sizes, no two placement areas may intersect, and no
   area may exceed its board's rectangle.
3. **Column order (R4).** Reading the left column top to bottom and then the right column top to bottom must equal element arrival
   order.
4. **Only two conditions trigger a board break (R5).** Left-column overflow only switches to the right column; right-column overflow only creates a new board;
   `board_break` creates a new board regardless of how full the current one is.
5. **Sequential columns.** Elements keep appending to the left column until the next element does not fit; then they continue from the top of the right column. After switching,
   there is no return to the left column; when the right column cannot fit an element, the new element must land at the top of the next board's left column.
6. **Erase acts only on the tail (§9).** Erase pops the last element; erasing a non-tail element is a no-op;
   there is no clear operation.
7. **Highlights limited to the current board (R6).** A highlight aimed at an element on a historical board is discarded.
8. **Snapshot round-trip consistency.** Serialize → reload → declarative state is exactly identical; transient bench state does not exist
   and is re-derived.

The "replay page" (`app/dev/board/page.tsx`) feeds a scripted command sequence into the
real store + engine, so that manual inspection can visually see the same set of invariants the tests assert.
