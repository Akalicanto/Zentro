import type { CashRow } from "./types.ts";

/** Reorders forecasts while retaining historical rows, amounts and statuses. */
export function reorderCashRows(
  rows: CashRow[],
  orderedIds: string[],
): CashRow[] {
  const planned = rows.filter((row) => row.status === "planned");
  const byId = new Map(planned.map((row) => [row.id, row]));
  if (
    orderedIds.length !== planned.length ||
    new Set(orderedIds).size !== planned.length ||
    orderedIds.some((id) => !byId.has(id))
  )
    throw Error(
      "Las filas han cambiado. Revisa la tabla antes de volver a ordenarla.",
    );
  let index = 0;
  return rows.map((row) =>
    row.status === "planned" ? byId.get(orderedIds[index++])! : row,
  );
}
