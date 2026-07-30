import { loadFont } from "@remotion/fonts";
import { continueRender, delayRender, staticFile } from "remotion";

// Reuses the woff2 files the classroom already ships, so the video and the
// product read as the same typographic system. Remotion's bundler targets
// chrome85 and has no top-level await, so rendering is held open by hand until
// every face has resolved.
//
// The retry budget matters on long renders: a font fetch that hangs rather than
// rejects is not covered by the catch below, and without retries one stalled
// page takes the whole movie with it. Retrying re-runs that frame on a fresh
// page, which is the right answer — falling through to system faces would put a
// visibly mistyped frame in the middle of the film.
const handle = delayRender("Loading IBM Plex faces", {
  retries: 2,
  timeoutInMilliseconds: 60_000,
});

Promise.all([
  loadFont({
    family: "IBM Plex Serif",
    url: staticFile("fonts/ibm-plex-serif-400.woff2"),
    weight: "400",
  }),
  loadFont({
    family: "IBM Plex Serif",
    url: staticFile("fonts/ibm-plex-serif-600.woff2"),
    weight: "600",
  }),
  loadFont({
    family: "IBM Plex Sans",
    url: staticFile("fonts/ibm-plex-sans-latin.woff2"),
    weight: "400",
  }),
  loadFont({
    family: "IBM Plex Mono",
    url: staticFile("fonts/ibm-plex-mono-500.woff2"),
    weight: "500",
  }),
])
  .then(() => continueRender(handle))
  .catch((error) => {
    console.error("Font loading failed; falling back to system faces", error);
    continueRender(handle);
  });
