import {
  debtTotals,
  addMonth,
  installmentDueDate,
  savingsDistribution,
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
  const currentMonth = date.slice(0, 7);
  const month =
    date < installmentDueDate(currentMonth, profile.salaryPayDay ?? 31)
      ? addMonth(currentMonth, -1)
      : currentMonth;
  const wealth = wealthTotals(profile);
  const distribution = savingsDistribution(profile);
  const { plan } = profile;
  const internalDebt = debtTotals(profile);

  return `# Análisis de mis ahorros, intereses, inversiones y deuda interna

Analiza estas cifras de Zentro. Responde en español, con explicaciones breves apoyadas en los datos.

1. Resume el ahorro acumulado y el avance hacia mi objetivo.
2. Explica cuánto aportan los intereses al ahorro total.
3. Resume el capital invertido y el importe mensual previsto para inversión.
4. Resume cuánto queda por reponer al ahorro y el importe mensual acordado.

## Cómo interpretar las cifras
- El ahorro total suma el ahorro por trabajo y el saldo de intereses. El ahorro asignado a cuentas y depósitos forma parte de ese total.
- El capital invertido recoge las aportaciones registradas. La valoración de mercado y la rentabilidad de la cartera requieren datos adicionales.
- La deuda interna es dinero por reponer al propio ahorro. El saldo de ahorro ya refleja las retiradas y reposiciones registradas.
- El símbolo — indica un importe sin registrar.
- Los saldos acumulados y el plan mensual son los actuales. El mes de referencia es el último cuyo día de cobro ya ha llegado.

Mes de referencia: ${month}

## Ahorro
- Ahorro por trabajo acumulado: ${money(wealth.work)}
- Ahorro total: ${money(wealth.savings)}
- Ahorro asignado a cuentas y depósitos: ${money(distribution.assigned)}
- Objetivo de ahorro: ${money(plan.savingsTarget)}
- Ahorro base mensual previsto: ${money(plan.saving)}

## Intereses
- Saldo acumulado de intereses: ${money(wealth.interest)}

## Inversión
- Capital invertido aportado: ${money(wealth.invested)}
- Inversión mensual prevista: ${money(plan.investment)}

## Deuda interna
- Total pendiente de reponer: ${money(internalDebt.pending)}
- Reposición mensual acordada: ${money(plan.repayment)}`;
}
