export const DESKTOP_BOARD_HEIGHT = 615;
export const DESKTOP_BOARD_HORIZONTAL_EXTENT = 874;

export function fitBoardViewport(frameWidth: number, frameHeight: number) {
  const scale =
    Number.isFinite(frameWidth) &&
    Number.isFinite(frameHeight) &&
    frameWidth > 0 &&
    frameHeight > 0
      ? Math.min(
          frameWidth / DESKTOP_BOARD_HORIZONTAL_EXTENT,
          frameHeight / DESKTOP_BOARD_HEIGHT,
        )
      : 1;
  return {
    scale,
    offsetX: Math.max(
      0,
      (frameWidth - DESKTOP_BOARD_HORIZONTAL_EXTENT * scale) / 2,
    ),
  };
}
