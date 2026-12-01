import test from "node:test";
import assert from "node:assert/strict";
import { financialPrompt } from "../../src/features/profile/services/financialPrompt.ts";
import { testProfile } from "../fixtures/profile.ts";

test("La plantilla fija recoge ahorro, intereses, inversión y deuda interna", () => {
  const profile = testProfile();
  const date = "2026-10-10";
  const original = financialPrompt(profile, date);
  profile.monthlyNetSalary = 180000;
  profile.cash = Number.MAX_SAFE_INTEGER;
  profile.mortgageOffer = 9000000;
  profile.daily.opening = 40000;
  profile.debts = [
    {
      id: "real",
      name: "Dentista",
      total: 11540,
      installments: [
        {
          month: "2026-10",
          amount: 11540,
          status: "reserved",
          paidAmount: 1040,
          reservedAmount: 9000,
        },
      ],
    },
    {
      id: "sim",
      name: "Simulación",
      kind: "fictional",
      total: 123000,
      installments: [{ month: "2026-10", amount: 123000, status: "pending" }],
    },
  ];
  assert.equal(financialPrompt(profile, date), original);

  profile.plan.repayment = 9000;
  profile.plan.savingsTarget = Number.MAX_SAFE_INTEGER;
  profile.interest.entries.push({
    id: "income",
    date,
    concept: "Intereses de prueba",
    amount: 123,
  });
  const result = financialPrompt(profile, date);
  assert.match(result, /Objetivo de ahorro: 90\.071\.992\.547\.409,91 €/);
  assert.match(result, /Intereses abonados y registrados este mes: 1,23 €/);
  assert.match(result, /Aportación de inversión registrada este mes: —/);
  assert.match(result, /Total pendiente de reponer: 60,00 €/);
  assert.match(result, /Reposición mensual acordada: 90,00 €/);
  assert.match(result, /Reposición prevista aún pendiente este mes: 60,00 €/);
  assert.match(result, /## Mi pregunta$/);
  const withoutAmounts = (prompt: string) =>
    prompt.replace(/-?\d[\d.]*,\d{2} €|—/g, "IMPORTE");
  assert.equal(
    withoutAmounts(result),
    withoutAmounts(financialPrompt(testProfile(), "2027-01-20")),
  );
});
