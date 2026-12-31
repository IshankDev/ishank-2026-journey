export type JourneyScene = "hero" | "overview" | "chapter" | "drive" | "editorial";

export const journeyState = {
  progress: 0,
  localProgress: 0,
  reducedMotion: false,
  scene: "hero" as JourneyScene,
  leg: 1,
  overviewYaw: 0,
  pointerX: 0,
  pointerY: 0,
};
