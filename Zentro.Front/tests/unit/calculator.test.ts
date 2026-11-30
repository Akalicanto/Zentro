import test from "node:test";
import assert from "node:assert/strict";
import { calculate } from "../../src/shared/utils/calculator.ts";

test("La calculadora respeta precedencia, signos, decimales y porcentajes", () => {
  for (const [expression, expected] of [
    ["2+3×4", 14],
    ["(2+3)*4", 20],
    ["(12,5+7,5)×3", 60],
    ["0,1+0,2", 0.3],
    ["10÷4", 2.5],
    ["-5+2", -3],
    ["2*-3", -6],
    ["200×10%", 20],
    ["(50+50)%", 1],
    ["1e-8*10", 1e-7],
    ["-0", 0],
  ] as const)
    assert.equal(calculate(expression), expected, expression);
});

test("La calculadora rechaza operaciones incompletas, división por cero y código", () => {
  for (const expression of [
    "",
    "2+",
    "(2+3",
    "1/0",
    "1/(2-2)",
    "1e999",
    "2..3",
    "2(3)",
    "Math.random()",
    "alert(1)",
    "globalThis",
    "1;2",
    "1".repeat(121),
  ])
    assert.throws(() => calculate(expression), expression);
  assert.throws(() => calculate("1/0"), /cero/);
});
