import { AbsoluteFill, Interactive } from "remotion";

// A lit room, not a void: warm paper stock (the classroom's --paper) with the
// light falling where the orb stands.
export const Backdrop = () => {
  return (
    <AbsoluteFill>
      <Interactive.Div
        name="Backdrop base"
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: "#f2eee5",
        }}
      />
      <Interactive.Div
        name="Backdrop bloom"
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "radial-gradient(120% 88% at 50% 34%, rgba(255, 253, 247, 0.95) 0%, rgba(242, 238, 229, 0) 62%)",
        }}
      />
      <Interactive.Div
        name="Backdrop vignette"
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "radial-gradient(100% 100% at 50% 46%, rgba(0, 0, 0, 0) 46%, rgba(94, 80, 58, 0.16) 100%)",
        }}
      />
    </AbsoluteFill>
  );
};
