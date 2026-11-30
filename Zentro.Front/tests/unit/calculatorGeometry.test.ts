import test from "node:test";
import assert from "node:assert/strict";
import {
  fitCalculatorFrame,
  resizeCalculatorFrame,
  type CalculatorCorner,
} from "../../src/shared/utils/calculatorGeometry.ts";

test("Las cuatro esquinas cambian el tamaño conservando fija la esquina opuesta", () => {
  const frame = { x: 300, y: 250, width: 320, height: 520 };
  const viewport = { width: 1440, height: 1100 };
  for (const corner of ["nw", "ne", "sw", "se"] as CalculatorCorner[]) {
    const west = corner.includes("w"),
      north = corner.includes("n");
    const resized = resizeCalculatorFrame(
      frame,
      corner,
      west ? -80 : 80,
      north ? -60 : 60,
      viewport,
    );
    assert.equal(resized.width, 400);
    assert.equal(resized.height, 580);
    assert.equal(
      west ? resized.x + resized.width : resized.x,
      west ? frame.x + frame.width : frame.x,
    );
    assert.equal(
      north ? resized.y + resized.height : resized.y,
      north ? frame.y + frame.height : frame.y,
    );
  }
});

test("El tamaño mínimo, el máximo y la posición se adaptan al espacio disponible", () => {
  const frame = { x: 300, y: 200, width: 320, height: 520 };
  const viewport = { width: 1440, height: 1100 };
  const small = resizeCalculatorFrame(frame, "se", -1000, -1000, viewport);
  assert.ok(small.width > 200 && small.height > 300);
  const large = resizeCalculatorFrame(frame, "se", 5000, 5000, viewport);
  assert.equal(large.width, 640);
  assert.equal(large.height, 850);
  const phone = fitCalculatorFrame(
    { ...large, x: 1200, y: 900 },
    { width: 320, height: 650 },
  );
  assert.ok(
    phone.x >= 8 &&
      phone.y >= 8 &&
      phone.x + phone.width <= 312 &&
      phone.y + phone.height <= 642,
  );
  const shortScreen = fitCalculatorFrame(frame, { width: 375, height: 300 });
  assert.ok(shortScreen.height <= 284);
});
