import { loadFont } from "@remotion/fonts";
import { continueRender, delayRender, staticFile } from "remotion";

// Reuses the woff2 files the classroom already ships, so the video and the
// product read as the same typographic system. Remotion's bundler targets
// chrome85 and has no top-level await, so rendering is held open by hand until
// every face has resolved.
const handle = delayRender("Loading IBM Plex faces");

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
