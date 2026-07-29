import { AbsoluteFill, Interactive } from "remotion";

export const Backdrop = () => {
  return (
    <AbsoluteFill>
      <Interactive.Div
        name="Backdrop base"
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: "#07070c",
        }}
      />
      <Interactive.Div
        name="Backdrop bloom"
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "radial-gradient(120% 90% at 50% 42%, rgba(90, 82, 232, 0.20) 0%, rgba(7, 7, 12, 0) 62%)",
        }}
      />
      <Interactive.Div
        name="Backdrop vignette"
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "radial-gradient(100% 100% at 50% 50%, rgba(0, 0, 0, 0) 45%, rgba(0, 0, 0, 0.62) 100%)",
        }}
      />
    </AbsoluteFill>
  );
};
