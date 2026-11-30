import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type KeyboardEvent,
} from "react";
import { GripVertical, Trash2 } from "lucide-react";
import type { CashRow } from "../../../domain/types.ts";
import InlineEdit from "../../../shared/components/InlineEdit.tsx";
import { Button } from "../../../shared/ui/index.tsx";
import { LazyMotion, domMax, m, useReducedMotion } from "motion/react";

type Props = {
  rows: CashRow[];
  kind: "expenses" | "incomes";
  onReorder: (orderedIds: string[]) => boolean;
  onUpdate: (
    id: string,
    field: "concept" | "amount",
    value: string | number | null,
  ) => boolean;
  onDelete: (id: string) => void;
};
type Drag = {
  pointerId: number;
  id: string;
  ids: string[];
  original: CashRow[];
};

export default function SortableCashRows({
  rows,
  kind,
  onReorder,
  onUpdate,
  onDelete,
}: Props) {
  const body = useRef<HTMLTableSectionElement>(null);
  const reducedMotion = useReducedMotion();
  const drag = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<string[] | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const cancel = () => {
    drag.current = null;
    setPreview(null);
    setDraggedId(null);
  };
  useEffect(() => {
    if (drag.current && drag.current.original !== rows) cancel();
  }, [rows]);
  const targetAt = (event: PointerEvent<HTMLElement>) => {
    const table = body.current;
    if (!table) return undefined;
    const bounds = table.getBoundingClientRect();
    if (
      event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom
    )
      return undefined;
    // Compare logical slots, not animated pixels. Otherwise a row sliding under
    // the pointer can trigger a second swap and make the order oscillate.
    for (const row of table.querySelectorAll<HTMLTableRowElement>(
      "tr[data-cash-id]",
    )) {
      const rectangle = row.getBoundingClientRect();
      const transform = getComputedStyle(row).transform;
      const translation =
        transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42;
      const top = rectangle.top - translation;
      if (event.clientY >= top && event.clientY < top + rectangle.height)
        return row.dataset.cashId;
    }
    return undefined;
  };
  const start = (event: PointerEvent<HTMLButtonElement>, id: string) => {
    if (!event.isPrimary || event.button !== 0 || rows.length < 2) return;
    setError("");
    drag.current = {
      pointerId: event.pointerId,
      id,
      ids: rows.map((row) => row.id),
      original: rows,
    };
    body.current?.setPointerCapture(event.pointerId);
    setDraggedId(id);
  };
  const move = (event: PointerEvent<HTMLTableSectionElement>) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const target = targetAt(event);
    if (!target || target === current.id) return;
    const ids = [...current.ids];
    const sourceIndex = ids.indexOf(current.id);
    const targetIndex = ids.indexOf(target);
    if (sourceIndex < 0 || targetIndex < 0) return;
    ids.splice(sourceIndex, 1);
    ids.splice(targetIndex, 0, current.id);
    current.ids = ids;
    setPreview(ids);
    if (event.clientY < 60) window.scrollBy(0, -18);
    else if (event.clientY > window.innerHeight - 60) window.scrollBy(0, 18);
  };
  const save = (ids: string[]) => {
    try {
      if (!onReorder(ids))
        throw Error("No se pudo guardar el orden de las filas.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudo guardar el orden.",
      );
    }
  };
  const finish = (event: PointerEvent<HTMLTableSectionElement>) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const inside = !!targetAt(event);
    cancel();
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    if (
      inside &&
      current.ids.some((id, index) => id !== current.original[index]?.id)
    )
      save(current.ids);
  };
  const keyboard = (event: KeyboardEvent<HTMLButtonElement>, id: string) => {
    if (event.key === "Escape") {
      cancel();
      return;
    }
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    setError("");
    const ids = rows.map((row) => row.id);
    const index = ids.indexOf(id);
    const target =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? ids.length - 1
          : index + (event.key === "ArrowUp" ? -1 : 1);
    if (target < 0 || target >= ids.length || target === index) return;
    ids.splice(index, 1);
    ids.splice(target, 0, id);
    save(ids);
  };
  const byId = new Map(rows.map((row) => [row.id, row]));
  const displayed = preview
    ? preview.map((id) => byId.get(id)).filter((row): row is CashRow => !!row)
    : rows;
  return (
    <LazyMotion features={domMax}>
      <tbody
        ref={body}
        className="cash-sortable-body"
        data-reordering={draggedId ? "true" : undefined}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
      >
        {displayed.map((row) => (
          <m.tr
            key={row.id}
            layout={reducedMotion ? false : "position"}
            initial={false}
            transition={{
              layout: {
                type: "spring",
                stiffness: 440,
                damping: 34,
                mass: 0.8,
              },
            }}
            style={{
              position: "relative",
              zIndex: draggedId === row.id ? 2 : 0,
            }}
            data-cash-id={row.id}
            className={draggedId === row.id ? "cash-row-dragging" : undefined}
          >
            <td>
              <div className="cash-concept-cell">
                <Button
                  type="button"
                  className="cash-row-grip"
                  aria-label={`Mover ${row.concept}`}
                  aria-describedby={
                    rows.length > 1 ? `${kind}-order-help` : undefined
                  }
                  title="Arrastra para ordenar; también puedes usar las flechas arriba y abajo"
                  disabled={rows.length < 2}
                  onPointerDown={(event) => start(event, row.id)}
                  onKeyDown={(event) => keyboard(event, row.id)}
                >
                  <GripVertical size={17} aria-hidden="true" />
                </Button>
                <InlineEdit
                  kind="text"
                  label={"Concepto " + row.concept}
                  value={row.concept}
                  onSave={(value) => onUpdate(row.id, "concept", value)}
                />
              </div>
            </td>
            <td>
              <InlineEdit
                label={"Importe " + row.concept}
                value={row.amount}
                onSave={(value) => onUpdate(row.id, "amount", value)}
              />
            </td>
            <td>
              <Button
                className="table-row-delete"
                aria-label={"Eliminar " + row.concept}
                onClick={() => onDelete(row.id)}
              >
                <Trash2 size={16} />
              </Button>
            </td>
          </m.tr>
        ))}
        {error && (
          <tr>
            <td colSpan={3}>
              <p className="error" role="alert">
                {error}
              </p>
            </td>
          </tr>
        )}
      </tbody>
    </LazyMotion>
  );
}
