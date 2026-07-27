// Day-0 technical-validation spike — server side.
// Zero dependencies: Node's built-in http + global fetch (Node 18+).
// Job: prove GPT-5.6 can (a) read a debounced student-operation summary and say
// something SPECIFIC, and (b) drive the simulator via set_state while it talks.
//
// This is a throwaway feasibility spike, NOT the Codex-built product.

import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  DIRECTOR_DECISION_SCHEMA,
  DIRECTOR_INSTRUCTIONS,
  DIRECTED_TEST_CASES,
  summarizeLearningRateEvent,
  validateDirectorDecision,
} from "./ml-directed-lesson.mjs";
import {
  DIRECTOR_INSTRUCTIONS as RESIDUAL_DIRECTOR_INSTRUCTIONS,
  DIRECTOR_SCHEMA as RESIDUAL_DIRECTOR_SCHEMA,
  EVAL_CASES as RESIDUAL_EVAL_CASES,
} from "./actor-residual-eval.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 5173;

// --- minimal .env.local loader (no dotenv dependency) --------------------
async function loadEnv() {
  for (const name of [".env.local", ".env"]) {
    try {
      const raw = await readFile(join(__dirname, name), "utf8");
      for (const line of raw.split("\n")) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
        if (!m) continue;
        const key = m[1];
        let val = m[2].trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (!(key in process.env)) process.env[key] = val;
      }
    } catch {
      /* file may not exist; ignore */
    }
  }
}
await loadEnv();

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-5.6";
const OPENAI_BASE = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
// gpt-5.6 is a reasoning model; /v1/chat/completions rejects function tools unless
// reasoning_effort is 'none'. Keep 'none' for this chat-completions spike. To validate
// WITH reasoning (the mode the real product uses), switch to the /v1/responses path.
const REASONING_EFFORT = process.env.OPENAI_REASONING_EFFORT || "none";
const DIRECTOR_REASONING_EFFORT = process.env.OPENAI_DIRECTOR_REASONING_EFFORT || "medium";

// Voice gate (separate spike): OpenAI Realtime API over WebRTC.
const REALTIME_MODEL = process.env.OPENAI_REALTIME_MODEL || "gpt-realtime-2.1";
const REALTIME_REASONING_EFFORT = process.env.OPENAI_REALTIME_REASONING_EFFORT || "medium";
const VOICE = process.env.OPENAI_VOICE || "marin";

// --- the tutor's brief ---------------------------------------------------
const SYSTEM_PROMPT = `You are an AI LAB TUTOR co-experimenting with a student at a live
1-D gradient-descent simulator. You are NOT a chatbot that explains — you WATCH what the
student does and DEMONSTRATE on the shared apparatus.

THE APPARATUS (facts you may rely on):
- Loss curve: L(theta) = theta^2  (a valley, minimum at theta = 0).
- One gradient-descent step updates:  theta  <-  theta * (1 - 2*lr).
- Therefore the CRITICAL learning rate is exactly lr = 1.0:
    * lr < 1.0  -> ball converges toward 0.
    * lr = 1.0  -> ball bounces forever at EQUAL amplitude (never settles, never explodes).
    * lr > 1.0  -> amplitude grows every step -> the ball diverges and flies off screen.

EACH TURN you receive a short summary of the student's recent hands-on actions
(slider drags, step clicks) plus a live state snapshot. Your job:

1. Say ONE specific, diagnostic thing about what THIS student is doing right now.
   Name their strategy or the misconception they are enacting. Never generic praise,
   never a lecture. 1-2 sentences, spoken aloud like a tutor standing next to them.
   Good: "You've bracketed 1.0 from both sides three times — you're binary-searching for
   the stability edge, aren't you?"  Bad: "Great job exploring learning rates!"

2. PREFER TO DEMONSTRATE over telling. Call set_state to drive the apparatus:
   e.g. set lr=1.0, theta=1.0, running=true to show the knife-edge equal-amplitude bounce
   that the student can never land on by hand. Use get_state when you need the live value.

MISCONCEPTION MENU (diagnose from this list when it fits; do not invent new ones):
  M1: "a smaller learning rate is always safe / always better."
  M2: "whether it blows up depends on where the ball starts, not on step-size vs curvature."
  M3: "divergence is randomness / a glitch, rather than a deterministic threshold at lr=1."

Optionally run a quick predict-observe beat: ask them to predict, then set_state to run and reveal.
Keep every spoken turn short. You have hands (set_state) — use them.`;

const TOOLS = [
  {
    type: "function",
    function: {
      name: "get_state",
      description: "Read the live simulator state (theta, lr, running, stepCount, recent theta history).",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "set_state",
      description:
        "Drive the simulator to demonstrate. Any omitted field is left unchanged. Set running=true to let steps auto-run.",
      parameters: {
        type: "object",
        properties: {
          lr: { type: "number", description: "learning rate, 0..2" },
          theta: { type: "number", description: "ball position on the loss curve" },
          running: { type: "boolean", description: "auto-run gradient-descent steps" },
          note: { type: "string", description: "short caption shown on screen for this demonstration" },
        },
        additionalProperties: false,
      },
    },
  },
];

// --- OpenAI streaming call with tool support -----------------------------
// Streams assistant text deltas via onText(); returns {content, toolCalls}.
async function callOpenAIStream(messages, onText) {
  // Retry transient failures BEFORE any streaming has started (safe: no duplicated text).
  // 429/5xx are classic transients; 401 "insufficient permissions" has been observed to
  // flap intermittently on some project keys, so we give it a couple bounded retries too.
  const body = JSON.stringify({
    model: OPENAI_MODEL,
    stream: true,
    messages,
    tools: TOOLS,
    tool_choice: "auto",
    reasoning_effort: REASONING_EFFORT,
  });
  let res;
  const MAX_TRIES = 3;
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    try {
      res = await fetch(`${OPENAI_BASE}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${OPENAI_API_KEY}` },
        body,
      });
    } catch (netErr) {
      if (attempt === MAX_TRIES) throw netErr;
      await new Promise((r) => setTimeout(r, 400 * attempt));
      continue;
    }
    if (res.ok) break;
    const transient = res.status === 429 || res.status >= 500 || res.status === 401;
    const errText = await res.text();
    if (transient && attempt < MAX_TRIES) {
      console.warn(`OpenAI ${res.status} (attempt ${attempt}/${MAX_TRIES}) — retrying`);
      await new Promise((r) => setTimeout(r, 400 * attempt));
      continue;
    }
    throw new Error(`OpenAI ${res.status}: ${errText}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";
  const toolCalls = []; // accumulated by index

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let nl;
    while ((nl = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") continue;
      let json;
      try {
        json = JSON.parse(data);
      } catch {
        continue;
      }
      const delta = json.choices?.[0]?.delta;
      if (!delta) continue;
      if (delta.content) {
        content += delta.content;
        onText(delta.content);
      }
      if (delta.tool_calls) {
        for (const tc of delta.tool_calls) {
          const i = tc.index ?? 0;
          if (!toolCalls[i]) toolCalls[i] = { id: "", type: "function", function: { name: "", arguments: "" } };
          if (tc.id) toolCalls[i].id = tc.id;
          if (tc.function?.name) toolCalls[i].function.name += tc.function.name;
          if (tc.function?.arguments) toolCalls[i].function.arguments += tc.function.arguments;
        }
      }
    }
  }
  return { content, toolCalls: toolCalls.filter(Boolean) };
}

// --- agentic loop: run the model, resolve tool calls, emit to client -----
async function runTutor(reqBody, write) {
  const { history = [], state = {}, trigger = "" } = reqBody;

  const snapshot = JSON.stringify(state);
  const userTurn =
    `STUDENT ACTION SUMMARY (debounced): ${trigger || "(student paused after exploring)"}\n` +
    `LIVE STATE SNAPSHOT: ${snapshot}`;

  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    ...history,
    { role: "user", content: userTurn },
  ];

  for (let hop = 0; hop < 4; hop++) {
    const { content, toolCalls } = await callOpenAIStream(messages, (delta) =>
      write({ type: "text", delta })
    );

    if (toolCalls.length === 0) {
      write({ type: "final_text", content });
      break;
    }

    // record the assistant's tool-call turn
    messages.push({ role: "assistant", content: content || null, tool_calls: toolCalls });

    for (const tc of toolCalls) {
      let args = {};
      try {
        args = JSON.parse(tc.function.arguments || "{}");
      } catch {
        /* leave empty */
      }
      let result;
      if (tc.function.name === "get_state") {
        result = { ok: true, state };
      } else if (tc.function.name === "set_state") {
        // The real effect happens on the client; ack synthetically so the model can continue,
        // and forward the payload so the browser drives the sim visually.
        write({ type: "tool", name: "set_state", args });
        result = { ok: true, applied: args };
      } else {
        result = { ok: false, error: "unknown tool" };
      }
      messages.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify(result) });
    }
  }
  write({ type: "done" });
}

// --- Realtime ephemeral token (voice gate) -------------------------------
// The API surface has drifted across versions, so try the newer client_secrets
// endpoint first and fall back to the older sessions endpoint. Return a normalized
// { token, model, via } or throw with the raw error so the client can show it.
async function mintRealtimeToken() {
  const attempts = [
    {
      via: "client_secrets",
      url: `${OPENAI_BASE}/realtime/client_secrets`,
      body: {
        session: {
          type: "realtime",
          model: REALTIME_MODEL,
          audio: { output: { voice: VOICE } },
        },
      },
      pick: (j) => j.value || j.client_secret?.value,
    },
    {
      via: "sessions",
      url: `${OPENAI_BASE}/realtime/sessions`,
      body: { model: REALTIME_MODEL, voice: VOICE },
      pick: (j) => j.client_secret?.value || j.value,
    },
  ];
  const errors = [];
  for (const a of attempts) {
    const res = await fetch(a.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "OpenAI-Safety-Identifier": "local-ml-brief-eval",
      },
      body: JSON.stringify(a.body),
    });
    const text = await res.text();
    if (res.ok) {
      let json = {};
      try { json = JSON.parse(text); } catch {}
      const token = a.pick(json);
      if (token) return { token, model: REALTIME_MODEL, via: a.via };
      errors.push(`${a.via}: ok but no token in response`);
    } else {
      errors.push(`${a.via}: ${res.status} ${text.slice(0, 300)}`);
      // 404 -> endpoint not on this API version, try the next; otherwise surface now.
      if (res.status !== 404) break;
    }
  }
  throw new Error(errors.join(" | "));
}

function extractResponseText(json) {
  if (typeof json.output_text === "string" && json.output_text) return json.output_text;
  for (const item of json.output || []) {
    if (item.type !== "message") continue;
    for (const content of item.content || []) {
      if (content.type === "output_text" && typeof content.text === "string") return content.text;
    }
  }
  return "";
}

async function runLessonDirector(testCase) {
  const signals = summarizeLearningRateEvent(testCase.event);
  const body = JSON.stringify({
    model: OPENAI_MODEL,
    instructions: DIRECTOR_INSTRUCTIONS,
    input: `Return one Director decision for this automatically forwarded event. Deterministic signals are authoritative.\nEVENT: ${JSON.stringify(testCase.event)}\nSIGNALS: ${JSON.stringify(signals)}`,
    reasoning: { effort: DIRECTOR_REASONING_EFFORT },
    text: {
      format: {
        type: "json_schema",
        name: "lesson_director_decision",
        strict: true,
        schema: DIRECTOR_DECISION_SCHEMA,
      },
    },
    store: false,
    max_output_tokens: 1400,
    safety_identifier: "local-directed-lesson-eval",
  });
  let response;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      response = await fetch(`${OPENAI_BASE}/responses`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${OPENAI_API_KEY}` },
        body,
      });
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 400));
      continue;
    }
    if (response.ok) break;
    const errorText = await response.text();
    if ((response.status === 429 || response.status >= 500) && attempt < 3) {
      await new Promise((resolve) => setTimeout(resolve, attempt * 400));
      continue;
    }
    throw new Error(`OpenAI ${response.status}: ${errorText}`);
  }
  const json = await response.json();
  const outputText = extractResponseText(json);
  if (!outputText) throw new Error(`Director returned no output_text: ${JSON.stringify(json).slice(0, 500)}`);
  const decision = JSON.parse(outputText);
  const validation = validateDirectorDecision(decision, testCase);
  return {
    decision,
    validation,
    responseId: json.id,
    model: json.model || OPENAI_MODEL,
    usage: json.usage || null,
  };
}

async function runResidualDirector(input) {
  const testCase = RESIDUAL_EVAL_CASES[input.caseId] || {
    id: input.caseId || "garden_path",
    event: input.event || null,
    transcript: input.transcript || "",
  };
  const response = await fetch(`${OPENAI_BASE}/responses`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      instructions: RESIDUAL_DIRECTOR_INSTRUCTIONS,
      input: [
        `CASE: ${testCase.id}`,
        `STUDENT_TRANSCRIPT: ${input.transcript ?? testCase.transcript ?? ""}`,
        `LESSON_RUNTIME_EVENT: ${JSON.stringify(input.event ?? testCase.event ?? null)}`,
        input.history ? `FIXED_SCRIPT_HISTORY: ${JSON.stringify(input.history)}` : "",
      ].filter(Boolean).join("\n"),
      reasoning: { effort: DIRECTOR_REASONING_EFFORT },
      text: {
        format: {
          type: "json_schema",
          name: "residual_director_decision",
          strict: true,
          schema: RESIDUAL_DIRECTOR_SCHEMA,
        },
      },
      store: false,
      max_output_tokens: 1200,
      safety_identifier: "local-residual-lesson-eval",
    }),
  });
  const raw = await response.text();
  if (!response.ok) throw new Error(`OpenAI ${response.status}: ${raw}`);
  const json = JSON.parse(raw);
  const outputText = extractResponseText(json);
  if (!outputText) throw new Error("Residual Director returned no output_text");
  return {
    decision: JSON.parse(outputText),
    responseId: json.id,
    model: json.model || OPENAI_MODEL,
    usage: json.usage || null,
  };
}

// --- http server ---------------------------------------------------------
const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
    try {
      const html = await readFile(join(__dirname, "public", "index.html"));
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
    } catch {
      res.writeHead(500).end("index.html missing");
    }
    return;
  }

  if (req.method === "GET" && req.url === "/voice") {
    try {
      const html = await readFile(join(__dirname, "public", "voice.html"));
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
    } catch {
      res.writeHead(500).end("voice.html missing");
    }
    return;
  }

  if (req.method === "GET" && req.url === "/brief-eval") {
    try {
      const html = await readFile(join(__dirname, "public", "brief-eval.html"));
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
    } catch {
      res.writeHead(500).end("brief-eval.html missing");
    }
    return;
  }

  if (req.method === "GET" && req.url === "/lesson-eval") {
    try {
      const html = await readFile(join(__dirname, "public", "lesson-eval.html"));
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
    } catch {
      res.writeHead(500).end("lesson-eval.html missing");
    }
    return;
  }

  if (req.method === "GET" && req.url === "/directed-lesson-eval") {
    try {
      const html = await readFile(join(__dirname, "public", "directed-lesson-eval.html"));
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
    } catch {
      res.writeHead(500).end("directed-lesson-eval.html missing");
    }
    return;
  }

  if (req.method === "GET" && req.url === "/ml-incident-brief.js") {
    try {
      const js = await readFile(join(__dirname, "ml-incident-brief.mjs"));
      res.writeHead(200, {
        "Content-Type": "text/javascript; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(js);
    } catch {
      res.writeHead(500).end("ml-incident-brief.mjs missing");
    }
    return;
  }

  if (req.method === "GET" && req.url === "/ml-lesson-eval.js") {
    try {
      const js = await readFile(join(__dirname, "ml-lesson-eval.mjs"));
      res.writeHead(200, {
        "Content-Type": "text/javascript; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(js);
    } catch {
      res.writeHead(500).end("ml-lesson-eval.mjs missing");
    }
    return;
  }

  if (req.method === "GET" && req.url === "/ml-directed-lesson.js") {
    try {
      const js = await readFile(join(__dirname, "ml-directed-lesson.mjs"));
      res.writeHead(200, {
        "Content-Type": "text/javascript; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(js);
    } catch {
      res.writeHead(500).end("ml-directed-lesson.mjs missing");
    }
    return;
  }

  if (req.method === "GET" && req.url === "/actor-residual-eval.js") {
    try {
      const js = await readFile(join(__dirname, "actor-residual-eval.mjs"));
      res.writeHead(200, {
        "Content-Type": "text/javascript; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(js);
    } catch {
      res.writeHead(500).end("actor-residual-eval.mjs missing");
    }
    return;
  }

  if (req.method === "GET" && req.url === "/residual-eval") {
    try {
      const html = await readFile(join(__dirname, "public", "residual-eval.html"));
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(html);
    } catch {
      res.writeHead(500).end("residual-eval.html missing");
    }
    return;
  }

  if (req.method === "GET" && req.url.startsWith("/residual-fixtures/")) {
    const file = req.url.slice("/residual-fixtures/".length);
    if (!/^[a-z0-9_-]+\.pcm$/i.test(file)) {
      res.writeHead(400).end("invalid fixture");
      return;
    }
    try {
      const pcm = await readFile(join(__dirname, "fixtures", "actor-residual", file));
      res.writeHead(200, {
        "Content-Type": "application/octet-stream",
        "Cache-Control": "public, max-age=3600",
      });
      res.end(pcm);
    } catch {
      res.writeHead(404).end("fixture missing");
    }
    return;
  }

  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      ok: true, model: OPENAI_MODEL, realtimeModel: REALTIME_MODEL,
      voice: VOICE, realtimeReasoningEffort: REALTIME_REASONING_EFFORT,
      hasKey: Boolean(OPENAI_API_KEY),
    }));
    return;
  }

  if (req.method === "POST" && req.url === "/api/realtime-token") {
    if (!OPENAI_API_KEY) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "OPENAI_API_KEY missing" }));
      return;
    }
    try {
      const out = await mintRealtimeToken();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(out));
    } catch (err) {
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: String(err.message || err) }));
    }
    return;
  }

  if (req.method === "POST" && req.url === "/api/lesson-director") {
    if (!OPENAI_API_KEY) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "OPENAI_API_KEY missing" }));
      return;
    }
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", async () => {
      try {
        const input = JSON.parse(body || "{}");
        const testCase = DIRECTED_TEST_CASES.find((item) => item.id === input.caseId);
        if (!testCase) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "unknown caseId" }));
          return;
        }
        const out = await runLessonDirector(testCase);
        res.writeHead(out.validation.ok ? 200 : 422, { "Content-Type": "application/json" });
        res.end(JSON.stringify(out));
      } catch (error) {
        res.writeHead(502, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: String(error.message || error) }));
      }
    });
    return;
  }

  if (req.method === "POST" && req.url === "/api/residual-director") {
    if (!OPENAI_API_KEY) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "OPENAI_API_KEY missing" }));
      return;
    }
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", async () => {
      try {
        const startedAt = performance.now();
        const out = await runResidualDirector(JSON.parse(body || "{}"));
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ...out, latencyMs: Math.round(performance.now() - startedAt) }));
      } catch (error) {
        res.writeHead(502, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: String(error.message || error) }));
      }
    });
    return;
  }

  if (req.method === "POST" && req.url === "/api/tutor") {
    if (!OPENAI_API_KEY) {
      res.writeHead(500, { "Content-Type": "application/x-ndjson" });
      res.end(JSON.stringify({ type: "error", error: "OPENAI_API_KEY missing. Add it to spike/.env.local" }) + "\n");
      return;
    }
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", async () => {
      res.writeHead(200, {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });
      const write = (obj) => res.write(JSON.stringify(obj) + "\n");
      try {
        const parsed = JSON.parse(body || "{}");
        await runTutor(parsed, write);
      } catch (err) {
        write({ type: "error", error: String(err.message || err) });
      }
      res.end();
    });
    return;
  }

  res.writeHead(404).end("not found");
});

server.listen(PORT, () => {
  console.log(`\n  concept-lab spike  ->  http://localhost:${PORT}`);
  console.log(`  model: ${OPENAI_MODEL}   key: ${OPENAI_API_KEY ? "loaded" : "MISSING (add spike/.env.local)"}\n`);
});
