import { loadEnvFile } from "node:process";

try {
  loadEnvFile(".env.local");
} catch (error) {
  if (error?.code !== "ENOENT") {
    throw error;
  }
}

const apiKey = process.env.OPENAI_API_KEY;
const apiBase = "https://api.openai.com/v1";
const maxAttempts = 3;

if (!apiKey) {
  throw new Error("OPENAI_API_KEY is required in .env.local or the process environment.");
}

const sleep = (milliseconds) =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

const shouldRetry = (status) => status === 401 || status === 429 || status >= 500;

async function requestWithRetry(label, path, body) {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    let response;

    try {
      response = await fetch(`${apiBase}${path}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
    } catch (error) {
      if (attempt === maxAttempts) {
        throw new Error(`${label} failed after ${maxAttempts} attempts: ${error.message}`);
      }

      console.warn(`${label}: network error (attempt ${attempt}/${maxAttempts}); retrying`);
      await sleep(400 * attempt);
      continue;
    }

    if (response.status === 200) {
      await response.body?.cancel();
      console.log(`${label}: 200`);
      return;
    }

    const detail = (await response.text()).slice(0, 500);
    if (shouldRetry(response.status) && attempt < maxAttempts) {
      console.warn(
        `${label}: ${response.status} (attempt ${attempt}/${maxAttempts}); retrying`,
      );
      await sleep(400 * attempt);
      continue;
    }

    throw new Error(`${label}: expected 200, received ${response.status}: ${detail}`);
  }
}

const checks = await Promise.allSettled([
  requestWithRetry("POST /v1/responses", "/responses", {
    model: "gpt-5.6",
    input: "Reply with OK.",
    max_output_tokens: 16,
  }),
  requestWithRetry("POST /v1/realtime/client_secrets", "/realtime/client_secrets", {
    session: {
      type: "realtime",
      model: "gpt-realtime-2.1",
    },
  }),
]);

const failures = checks
  .filter((result) => result.status === "rejected")
  .map((result) => result.reason?.message ?? String(result.reason));

if (failures.length > 0) {
  throw new AggregateError(failures, `${failures.length} key permission check(s) failed.`);
}
