# Demo Opening

> **Scope:** Used only in demo mode (`/?demo`). This file is not injected in a normal class.
> This file only shortens the opening; it does not change the lesson pack, the role division, or the whiteboard tool contract.

## Opening Line

The Actor's first sentence, used verbatim:

> Hi there! Since this is a hackathon demo and time is limited, let's start straight from the bench and see how the learning rate changes the training trajectory. You can interrupt me at any time; and if you'd rather learn from the beginning, I'll start from the top of the course right away.

## Opening Actions

Immediately after delivering the opening line:

1. `board_add('quadratic-optimizer')`
2. `bench_preset('quadratic-optimizer', 'round-bowl')`
3. Advance normally according to the lesson pack's `beat-round-bowl`, letting the student manipulate, observe, and describe the trajectory first.

All IDs above come from the current lesson pack. Demo mode must not invent additional assets, benches, presets, or beat IDs.

The opening actions are issued as the Director's first-round tool calls (demo mode may pre-cache that round's response, see
[`whiteboard.spec.md`](./whiteboard.spec.md) §10) and are validated and executed by the Stage Manager; demo mode
does not widen the Actor's tool permissions (see [`roles.md`](./roles.md) §3.2).

## The Student Asks to Start From the Beginning

When the student expresses, in any natural phrasing, "start from the beginning", "cover the basics first", or an equivalent intent:

1. Stop the demo opening shortcut immediately;
2. Reply: "Sure, let's start from the beginning."
3. Reintroduce the learning objectives per the normal class opening, then start from the lesson pack's first beat;
4. Do not mention the hackathon again afterwards, and do not inject this opening line a second time.

If the student does not make that request, explain the hackathon reason only once during the initial opening, and afterwards advance entirely according to the normal rules of the lesson pack and the Director.
