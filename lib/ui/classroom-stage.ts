export const CLASSROOM_STAGE_WIDTH = 1440;
export const CLASSROOM_STAGE_HEIGHT = 900;

export function fitClassroomStage(
  viewportWidth: number,
  viewportHeight: number,
) {
  const scale =
    Number.isFinite(viewportWidth) &&
    Number.isFinite(viewportHeight) &&
    viewportWidth > 0 &&
    viewportHeight > 0
      ? Math.min(
          1,
          viewportWidth / CLASSROOM_STAGE_WIDTH,
          viewportHeight / CLASSROOM_STAGE_HEIGHT,
        )
      : 1;
  const width = CLASSROOM_STAGE_WIDTH * scale;
  const height = CLASSROOM_STAGE_HEIGHT * scale;
  return {
    scale,
    width,
    height,
    left: (viewportWidth - width) / 2,
    top: (viewportHeight - height) / 2,
  };
}
