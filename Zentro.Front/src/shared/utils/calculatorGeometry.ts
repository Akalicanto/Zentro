export type CalculatorFrame = {
  x: number;
  y: number;
  width: number;
  height: number;
};
export type CalculatorCorner = "nw" | "ne" | "sw" | "se";
export type CalculatorViewport = { width: number; height: number };
export const defaultCalculatorSize = { width: 320, height: 520 };
const padding = 8;
const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, Math.min(min, max)), max);

export function fitCalculatorFrame(
  frame: CalculatorFrame,
  viewport: CalculatorViewport,
): CalculatorFrame {
  const width = clamp(
    frame.width,
    240,
    Math.max(1, Math.min(640, viewport.width - padding * 2)),
  );
  const height = clamp(
    frame.height,
    360,
    Math.max(1, Math.min(850, viewport.height - padding * 2)),
  );
  return {
    width,
    height,
    x: clamp(
      frame.x,
      padding,
      Math.max(padding, viewport.width - width - padding),
    ),
    y: clamp(
      frame.y,
      padding,
      Math.max(padding, viewport.height - height - padding),
    ),
  };
}

/** The opposite corner stays anchored while the chosen corner follows the pointer. */
export function resizeCalculatorFrame(
  frame: CalculatorFrame,
  corner: CalculatorCorner,
  dx: number,
  dy: number,
  viewport: CalculatorViewport,
): CalculatorFrame {
  const west = corner.includes("w"),
    north = corner.includes("n");
  const right = frame.x + frame.width,
    bottom = frame.y + frame.height;
  const width = clamp(
    frame.width + (west ? -dx : dx),
    240,
    Math.max(
      1,
      Math.min(
        640,
        west ? right - padding : viewport.width - frame.x - padding,
      ),
    ),
  );
  const height = clamp(
    frame.height + (north ? -dy : dy),
    360,
    Math.max(
      1,
      Math.min(
        850,
        north ? bottom - padding : viewport.height - frame.y - padding,
      ),
    ),
  );
  return {
    x: west ? right - width : frame.x,
    y: north ? bottom - height : frame.y,
    width,
    height,
  };
}
