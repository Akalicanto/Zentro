import {
  debtTotals,
  monthSeries,
  savingsDistribution,
  sum,
  today,
  wealthTotals,
  type Profile,
} from "../../../domain/index.ts";

const wholeEuros = new Intl.NumberFormat("es-ES", { useGrouping: "always" });

function money(cents: number | null | undefined): string {
  if (cents == null) return "—";
  const absolute = BigInt(Math.abs(cents));
  return `${cents < 0 ? "-" : ""}${wholeEuros.format(absolute / 100n)},${String(absolute % 100n).padStart(2, "0")} €`;
}

export function financialPrompt(profile: Profile, date = today()): string {
  const month = date.slice(0, 7);
  const wealth = wealthTotals(profile);
  const distribution = savingsDistribution(profile);
  const monthlySaving = profile.savings.find((row) => row.month === month);
  const monthlyInvestment = profile.investment.find(
    (row) => row.month === month,
  );
  const interestReceived = sum(
    profile.interest.entries
      .filter((entry) => entry.date.startsWith(month) && entry.amount > 0)
      .map((entry) => entry.amount),
  );
  const { plan } = profile;
  const internalDebt = debtTotals(profile);
  const repaymentThisMonth =
    monthSeries(profile, "savings", month).find((row) => row.month === month)
      ?.plannedRepayment ?? 0;

  return `# Análisis de mis ahorros, intereses, inversiones y deuda interna

Analiza estas cifras de Zentro. Responde en español, con explicaciones breves apoyadas en los datos.

1. Resume el ahorro acumulado y el avance hacia mi objetivo.
2. Explica cuánto aportan los intereses al ahorro total.
3. Compara las aportaciones de ahorro e inversión registradas este mes con el plan mensual. Señala qué datos faltarían para valorar la rentabilidad.
4. Resume cuánto queda por reponer al ahorro y cómo encaja en el plan de este mes.

## Cómo interpretar las cifras
- El ahorro total suma el ahorro por trabajo y el saldo de intereses. El ahorro asignado a cuentas y depósitos forma parte de ese total.
- El capital invertido recoge las aportaciones registradas. La valoración de mercado y la rentabilidad de la cartera requieren datos adicionales.
- La deuda interna es dinero por reponer al propio ahorro. El saldo de ahorro ya refleja las retiradas y reposiciones registradas.
- El símbolo — indica un importe sin registrar.

## Ahorro
- Ahorro por trabajo acumulado: ${money(wealth.work)}
- Ahorro total: ${money(wealth.savings)}
- Ahorro asignado a cuentas y depósitos: ${money(distribution.assigned)}
- Objetivo de ahorro: ${money(plan.savingsTarget)}
- Aportación base de ahorro registrada este mes: ${money(monthlySaving?.actual)}
- Ahorro base mensual previsto: ${money(plan.saving)}

## Intereses
- Saldo acumulado de intereses: ${money(wealth.interest)}
- Intereses abonados y registrados este mes: ${money(interestReceived)}

## Inversión
- Capital invertido aportado: ${money(wealth.invested)}
- Aportación de inversión registrada este mes: ${money(monthlyInvestment?.actual)}
- Inversión mensual prevista: ${money(plan.investment)}

## Deuda interna
- Total pendiente de reponer: ${money(internalDebt.pending)}
- Reposición mensual acordada: ${money(plan.repayment)}
- Importe repuesto este mes: ${money(monthlySaving?.repayment ?? 0)}
- Reposición prevista aún pendiente este mes: ${money(repaymentThisMonth)}

## Mi pregunta`;
}
