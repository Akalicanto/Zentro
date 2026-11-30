import test from "node:test";
import assert from "node:assert/strict";
import { reorderCashRows } from "../../src/domain/cashOrder.ts";
import { cashTotals, type CashRow } from "../../src/domain/index.ts";
import { testProfile } from "../fixtures/profile.ts";

test("Reordenar previsiones conserva importes, saldo e históricos en ambas tablas", () => {
  const rows: CashRow[] = [
    {
      id: "a",
      concept: "Primero",
      amount: 10540,
      status: "planned",
      includedInOpening: false,
    },
    {
      id: "old",
      concept: "Histórico",
      amount: 300,
      status: "done",
      includedInOpening: true,
    },
    {
      id: "b",
      concept: "Segundo",
      amount: 800,
      status: "planned",
      includedInOpening: false,
    },
    {
      id: "c",
      concept: "Tercero",
      amount: 900,
      status: "planned",
      includedInOpening: false,
    },
  ];
  const original = structuredClone(rows);
  const reordered = reorderCashRows(rows, ["c", "a", "b"]);
  assert.deepEqual(
    reordered.map((row) => row.id),
    ["c", "old", "a", "b"],
  );
  assert.equal(reordered[1], rows[1]);
  assert.deepEqual(rows, original);
  assert.deepEqual(
    [...reordered].sort((a, b) => a.id.localeCompare(b.id)),
    [...rows].sort((a, b) => a.id.localeCompare(b.id)),
  );
  for (const kind of ["expenses", "incomes"] as const) {
    const profile = testProfile();
    profile.daily[kind] = rows;
    assert.deepEqual(
      cashTotals({
        ...profile,
        daily: { ...profile.daily, [kind]: reordered },
      }),
      cashTotals(profile),
    );
  }
  for (const ids of [
    ["a", "a", "c"],
    ["a", "b"],
    ["a", "b", "foreign"],
    ["old", "a", "b"],
  ])
    assert.throws(() => reorderCashRows(rows, ids));
});
