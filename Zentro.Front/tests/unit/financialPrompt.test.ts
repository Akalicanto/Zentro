import test from "node:test";
import assert from "node:assert/strict";
import { financialPrompt } from "../../src/features/profile/services/financialPrompt.ts";
import { testProfile } from "../fixtures/profile.ts";

test("La plantilla fija recoge ahorro, intereses, inversión y deuda interna", () => {
  const profile = testProfile();
  const date = "2026-10-31";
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
  assert.match(result, /Saldo acumulado de intereses: 15,23 €/);
  assert.match(result, /Última aportación base de ahorro registrada: 500,00 €/);
  assert.match(result, /Última aportación de inversión registrada: 200,00 €/);
  assert.match(result, /Total pendiente de reponer: 60,00 €/);
  assert.match(result, /Reposición mensual acordada: 90,00 €/);
  assert.doesNotMatch(
    result,
    /Intereses registrados en el mes de referencia|Mes de esa aportación|Mi pregunta/,
  );
  const withoutAmounts = (prompt: string) =>
    prompt.replace(/-?\d[\d.]*,\d{2} €|\d{4}-\d{2}|—/g, "VALOR");
  assert.equal(
    withoutAmounts(result),
    withoutAmounts(financialPrompt(testProfile(), "2027-01-20")),
  );
});

test("La nómina define el mes de referencia y se conserva la última aportación real, incluido cero", () => {
  const profile = testProfile();
  profile.investment.push(
    { ...profile.investment[0], month: "2027-01", actual: 0 },
    { ...profile.investment[0], month: "2027-02", actual: null },
    { ...profile.investment[0], month: "2027-03", actual: 12345 },
  );
  const before = financialPrompt(profile, "2027-02-27");
  assert.match(before, /Mes de referencia: 2027-01/);
  assert.match(before, /Última aportación de inversión registrada: 0,00 €/);
  const payDay = financialPrompt(profile, "2027-02-28");
  assert.match(payDay, /Mes de referencia: 2027-02/);
  assert.match(payDay, /Última aportación de inversión registrada: 0,00 €/);
  profile.salaryPayDay = 15;
  assert.match(
    financialPrompt(profile, "2027-03-14"),
    /Mes de referencia: 2027-02/,
  );
  assert.match(
    financialPrompt(profile, "2027-03-15"),
    /Última aportación de inversión registrada: 123,45 €/,
  );
});
