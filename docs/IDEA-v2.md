# IDEA v2 — Confirmed Decisions (Only What's Settled)

> **One-sentence positioning: gradient descent has never had a lab session — now it does.
> An AI tutor that doesn't tell you you're wrong, but builds an experiment on the spot to show you that you are.**

Product name (settled): **Ms. Smith** — the product is a teacher, so it carries a teacher's name.

Earlier working-name candidates (superseded):
- **Prove Me Wrong** — the mechanism is the name; retained as the subtitle line
- **First Lab** — "the first laboratory for these subjects"

---

## 1. Problem and Audience

**Audience: first- and second-year STEM students hitting the "wall of abstraction" for the first time.**
The optimization chapter of an introductory machine learning course is the classic imagination cliff: the concepts have rigorous definitions and formulas, but no picture.
A student can recite the gradient descent update rule, yet cannot see why the same learning rate converges on one terrain and
oscillates on another. Text-only AI tutoring has limited power against this kind of confusion — this mental model needs to be "seen" and "handled".

**Impact framing (must go into the README and the video):**
Schools and students without one-on-one tutors or high-quality interactive visualization resources can also, for the first time, "run an optimization experiment with their own hands" in a browser;
gradient descent used to have only formulas and curves — now it has a lab you can operate, one that responds to the student's behavior.
For international students taking classes in a second language: the teacher explains intuition in their native language while keeping the textbook's original terminology and notation —
language no longer adds a second wall in front of abstract concepts. (Note: international students are an extension of the impact narrative, not a second audience;
the audience definition and the topic formula stay singular.)

**Filling in the topic formula:**
First- and second-year STEM students, whose pain point when self-studying abstract concepts is "I can't see it, so I can't get it",
using GPT-5.6's ability to read and write experiment state + generate experiments on demand,
solved through the genuine pedagogy of predict-observe-explain (POE) + misconception diagnosis.

## 2. Form: A Whiteboard

The class = one whiteboard, with benches embedded in it.

- **We define the whiteboard elements; the AI can only invoke them**: notes, arrows, and other elements are all types we predefine, and the AI picks from them rather than improvising. Board writing is append-only: the AI may add elements, and may erase an element it just added only to correct a mistake; an element already placed never moves, and the whole whiteboard is never cleared.
- **A layout engine is needed**: for the AI to arrange the layout, with layout quality guaranteed by the engine.
- **Both voice and text input are supported.**
- **The whole whiteboard is exposed as one JSON state, and the AI is omniscient**: which elements are on the board, which section we've reached, what was answered on a quiz card, what was dragged on the bench — the AI can read it at any time; and it can also operate any element on the board itself at any time. The bidirectionality of Mechanism One belongs not just to the bench but to the whole whiteboard.
- **Quiz cards are not an exam; they are diagnostic feed for the bench**: a quiz card is one of the predefined whiteboard elements, and each wrong option maps to an entry in the misconception library. How you get a quiz card wrong determines how the AI sets the trap on the bench — "you just took a temporary drop in loss for stable training; come on, let's look at the bench." For knowledge points where no bench is deployed, the quiz degrades to an **interactive quiz** (a hands-on question you can operate directly on the whiteboard), rather than a purely static multiple-choice question.
- **Degradation chain**: if the whiteboard class can't be finished → fall back to the "bench + voice conversation only" form, and the product still holds. Extension is an option, not a bet.

## 3. The Bench

- **The lesson-pack author identifies which concepts are better taught with a bench**, and prepares benches, figures, misconceptions, and counterexample material for those places.
- **A bench is not free-form HTML generated at runtime, but a reviewed React component inside the repository implementing a uniform contract**: it exposes a JSON state API (set_state / get_state) and reports the student's action stream per spec. The lesson pack references only components and already-calibrated presets; it carries no executable code.

### The Iron Law of Assets and Scheduling: Blocks and Lesson Plan Prefabricated, Class Decisions Live

- **Lesson plan primary, asset library secondary**: the lesson pack carries one human-written lesson mainline (beats + default actions + advance conditions; for the structure see `design/lesson-pack.spec.md` §2.2) and the asset library it references; the brief, board cards, figures, benches, presets, and misconceptions are all written and validated in advance. The Director does not invent the class live; it decides only three things live: when a beat advances, which branch the diagnosis hits, and how to recover when the student goes off script — which counterexample, and when to play it, still depend entirely on this particular student.
- **No lesson/codegen during class**: no compile waits, and no unvalidated code enters the class. When a lesson pack fails to load or the existing benches can't cover the question, degrade honestly using predefined figures/cards.
- **Counterexamples are composed instantly by parameterization**: make the flagship bench's parameter space wide (terrain, curvature, learning rate, starting point, and momentum parameters), prefer human-calibrated presets, and only use a schema-constrained set_state patch for genuinely unforeseeable questions. Both paths complete in milliseconds.

### Mechanism One: A Bidirectional Bench (an Experiment Shared by Teacher and Student, Not a Player)

Each concept renders as an interactive simulator that exposes a JSON state API (set_state / get_state).

- **The AI can operate it**: demonstrating by hand while explaining ("watch — I'll turn up the maximum curvature; notice how the same learning rate goes from converging to oscillating");
  it can set knife-edge states a student would never hit on their own (a learning rate exactly at critical, with the ball bouncing at constant amplitude forever).
- **The AI can read the student's action stream**: what was dragged, where it stopped, what was tried repeatedly — after debouncing/summarization it enters the
  conversation context: "I see you went back and forth near 1.0 seven times; you're looking for that dividing line, right?"

### Mechanism Two: Predict → Experiment → Proven Wrong → Rebuild (the Main Loop)

Not "teach then test" — the order is reversed (predict-observe-explain, a mature method from physics education research):

1. The AI poses a prediction question, and the student places a bet first;
2. The simulator runs, and **the student's prediction and the real result are overlaid in the same frame**, making the error directly visible;
3. The AI does not say "you're wrong", but diagnoses which **classic misconception documented in the literature** you stepped on
   (each lesson pack prefabricates a validated misconception library, including targeted counterexample experiment designs);
4. The AI **selects and parameterizes a directed counterexample experiment on the spot** so that you discover the contradiction yourself and rebuild the concept.

The AI also sets pedagogical "traps" (garden path): let you get one right first, fatten up the wrong intuition, then strike.

### Mechanism Three: Experimental Assessment (Setting Questions = Building Faults, Not Multiple Choice)

- Challenge tasks are completed inside the simulator: "find the largest learning rate that converges within a step budget", "determine which curvature direction causes oscillation";
- The finale question type is **fault diagnosis**: "I broke a training run, the loss is exploding, you get three experiments — fix it"
  — a diagnosis game in the state space, generated live according to what the student has already mastered;
- Keep the "beyond-syllabus extension" hook, but let it grow out of the student's own experiment
  ("that zigzag problem you found is exactly why momentum exists — want to try giving the ball some inertia?").

## 4. The AI's Four Irreplaceable Roles (Design Iron Law)

| Role | What it does | Why it's impossible without AI |
|---|---|---|
| Strategy diagnostician | Reads the action stream, says what you're thinking and where you're stuck | A prefabricated sim has no ability to "see you" |
| Counterexample designer | Selects and parameterizes an experiment on the spot from validated blocks, targeting the wrong conclusion you just stated | A fixed script won't choose the counterexample and timing based on this student's current conclusion |
| Co-experimenter | Operates by hand, sets knife-edge states, designs the proven-wrong sequence | Requires real-time reasoning over simulator state |
| Fault question-setter | What it sets is not a question, but a broken state awaiting diagnosis | Must be generated live per individual mastery |

**Iron law: any AI line or any interaction in the video that a pre-recorded animation + fixed copy could also perform gets cut.**
"AI explains a concept" does not pass this line; "AI says you're using bisection to find the critical value" does.

## 5. Voice Architecture: Director–Actor

- **GPT-5.6 = Director** (misconception diagnosis, trap setting, counterexample experiment design — all the heavy reasoning);
- **The Realtime voice model = Actor** (the mouth and ears, responsible for speaking, performing, and operating live).

**Learning-science basis (cited in the README)**: Mayer's modality principle — narration via listening and demonstration via looking
significantly outperforms "reading captions while watching". The structural defect of a text chat box: at the very moment the AI says "watch this",
the student's eyes are precisely on the bubble, not on the whiteboard. Voice gives the eyes back to the whiteboard and the bench.

**Voice is a first-class citizen (validated on Day 0)**: voice quality has been validated, and voice teaching is the default form;
text mode is second-class, retained as a fully usable fallback (a judge with no mic or in a noisy environment can still get through the whole flow).

**Multilingual is access (international students)**: the Realtime API is natively multilingual, with zero extra engineering. The selling point is the combination:
"terminology follows the English textbook, intuition is explained in the native language" — international students don't have to build intuition through a second language.
If the video has room, give 5–10 seconds of a switch shot with English captions (one "switch to Chinese",
the same bench continuing while the voice turns to Chinese); if there's no room, cut the shot and keep just one line in the README — no real loss.

## 6. Demo Scope (Locked)

The only primary demo domain is machine learning optimization; all engineering and video time goes into the full learning-rate loop:

| Domain | Bench | Proven-wrong moment | Challenge task |
|---|---|---|---|
| ML: learning rate | Ball descending a loss surface, drag the learning rate | Turn it past the critical value and the ball oscillates → explodes out of frame | "Find the largest learning rate that converges within 20 steps", fix a broken training run |

No backup domain is set; the hackathon version first makes this single teaching loop complete, stable, and demonstrable.

**Paradigm boundary (goes into the README, raises the ceiling):**
Suitable = stateful + operable parameters + counterintuitive behavior. Unsuitable = purely declarative knowledge, pure proof writing.
Extension form: ∀∃ definitions are naturally two-player games (ε-δ games, compactness covering games) — the primitive library reserves a
"quantifier game" interface, not implemented within three days, but one README line "the paradigm extends to
adversarial quantifier games" shows the ceiling.

## 7. Why Only Possible in July 2026 (Judges Will Ask)

In the GPT-4 era, even generating a working D3 demo was unreliable. This project requires the model to:

1. **Reason over simulator state in real time** — read the student's action stream and infer their strategy and mental model;
2. **Maintain a reliable tool-call chain** — bidirectional set_state/get_state operation, responding in seconds;
3. **Compose and generate experiments on demand** — parameterize a counterexample scenario targeting the sentence the student just said;
4. Read the textbook with long context and speak using the notation from the student's own courseware;
5. **Do real-time voice + tool calls simultaneously** — like a real teacher, talking while working, and interruptible.

All five are capabilities that only became stably unlocked in the GPT-5.6 era. The AI is the protagonist, not the voiceover for simulation software.

## 8. The Four Generative Evidences (the S-killer Defense; Must Be Delivered)

The S-killer question: "isn't this just a hand-made sim + a chat box?" The defense:

0. **Assets and the lesson-plan skeleton are prefabricated; the class path is decided live**: the lesson pack contains no pre-written dialogue and no timeline-based timed script.
   Branch direction, counterexample timing, and the actual class path are decided in real time by the Director based on this student's predictions and actions,
   and all board writing is produced by live tool calls — never a replay.
1. **The causal chain of a counterexample generated live**: the video must make it clear — the canyon terrain appears only **after** the student says
   "small learning rates are always safe". The README guides the judges: "try telling it a wrong conclusion and see what experiment it builds for you."
2. **The same bench, different students, different paths**: the README includes two 30-second recordings — the same gradient descent bench,
   two wrong strategies leading to completely different dialogue and challenges. Proof that no script exists.
3. **The "experiment recipe" button**: the class shell outside the whiteboard offers an unobtrusive read-only drawer showing the AI's
   parameterization decisions for this experiment (which terrain it chose, which misconception it targeted). What's prefabricated are the blocks; how they're assembled is live reasoning.

**The hand-made flagship bench + lesson-pack load validation are responsible for "it doesn't crash"; live scheduling and the parameterized causal chain are responsible for "it's real" — you need both; missing either means it's not an S.**

## 9. Differentiation at a Glance (Defense Ammunition)

- **vs PhET / Labster (virtual labs)**: they provide human-prefabricated simulations; we provide an AI teacher that can read a student's strategy
  and select and parameterize optimization experiments in real time against that individual's misconceptions.
  Deliberately do **not** call ourselves a "virtual lab" and do not enter that red-ocean category.
- **vs Claude Artifacts / ChatGPT Canvas (generate a demo toy)**: the difference is textbook grounding
  + pedagogical structure (the POE loop, the misconception library, experimental assessment). This is a learning product, not a code toy.
- **vs the death list (tutor wrappers / quiz generators / notes-to-summary)**: the main loop is not Q&A, not question generation,
  and certainly not "PDF into pretty courseware" — the AI's core action is building experiments and diagnosing strategy.
- **Pedagogical literature backing (cited in the README)**: predict-observe-explain (White & Gunstone),
  the Force Concept Inventory misconception list (Hestenes), desirable difficulties (Bjork).

**Messaging iron law (death-list defense)**: never say "upload a PDF to generate a course"; say
"**one lesson pack becomes a teacher and a laboratory**". The whiteboard form makes this line literally true:
there is no "generated courseware" and no fixed replay, only a class scheduled in real time by the Director for the student in front of it.
The demo's center of gravity is always the teacher's voice, the writing on the whiteboard, and the bench.

## 10. User Journey (Learning Rate as the Example; the Embryo of the Video Storyboard)

0. **Class starts**: enter the preset ML learning-rate lesson pack → the whiteboard class unfolds, the AI teacher begins, and formulas and notes go on the board one by one from the Director,
   with two quiz cards (the one answered wrong becomes material for the later bench trap); at the cliff edge, the bench unfolds on the whiteboard;
1. **Grounding**: throughout, the AI speaks using your textbook's η notation and the formula from §3.2;
2. **Set the trap, prove them wrong**: η=0.1→0.2 gets it right first and fattens the intuition; η=1.1 and the ball explodes out of frame;
3. **Read the strategy**: the student explores freely and the AI nails it — "you're bisecting near 1.0 to find the boundary, right?" —
   then sets the critical value by hand, and the ball bounces at constant amplitude forever, drawing out the relationship between step size and curvature;
4. **Counterexample generation**: the student says "I'll just use 0.05 from now on; smaller is always safe" → the AI builds a narrow canyon terrain on the spot,
   and the same η zigzags for 200 steps without reaching the bottom — the safe learning rate depends on the terrain, and the momentum hook gets planted along the way;
5. **Fault assessment + closing**: fix a broken training run; the AI writes the summary in the courseware's notation and offers a beyond-syllabus extension slider.

Beats 2–4 strung together run under 90 seconds, enough for judges to grasp the very fact that "with AI vs without AI is a huge difference".
