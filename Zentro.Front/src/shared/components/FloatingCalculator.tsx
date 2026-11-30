import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { Calculator, Minus, Delete, Copy, Check } from "lucide-react";
import { Button } from "../ui/index.tsx";
import { calculate } from "../utils/calculator.ts";
import {
  defaultCalculatorSize,
  fitCalculatorFrame,
  resizeCalculatorFrame,
  type CalculatorFrame,
  type CalculatorCorner,
} from "../utils/calculatorGeometry.ts";

const storageKey = "zentro.calculator.v1";
const allowed = /^[\d\s.,+\-*/×÷−()%eE]*$/;
type CalculatorState = {
  open: boolean;
  expression: string;
  previous: string;
  solved: boolean;
  position?: { x: number; y: number } | null;
  size?: { width: number; height: number };
};
function initialState(): CalculatorState {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (
      stored &&
      typeof stored.expression === "string" &&
      stored.expression.length <= 120 &&
      allowed.test(stored.expression)
    )
      return {
        open: stored.open === true,
        expression: stored.expression,
        previous:
          typeof stored.previous === "string"
            ? stored.previous.slice(0, 120)
            : "",
        solved: stored.solved === true,
        position:
          Number.isFinite(stored.position?.x) &&
          Number.isFinite(stored.position?.y)
            ? stored.position
            : null,
        size:
          Number.isFinite(stored.size?.width) &&
          Number.isFinite(stored.size?.height)
            ? stored.size
            : undefined,
      };
  } catch {
    /* Storage is optional. */
  }
  return { open: false, expression: "", previous: "", solved: false };
}
const keys = [
  "C",
  "(",
  ")",
  "÷",
  "7",
  "8",
  "9",
  "×",
  "4",
  "5",
  "6",
  "−",
  "1",
  "2",
  "3",
  "+",
  "%",
  "0",
  ",",
  "=",
];
const labels: Record<string, string> = {
  C: "Borrar todo",
  "(": "Abrir paréntesis",
  ")": "Cerrar paréntesis",
  "÷": "Dividir",
  "×": "Multiplicar",
  "−": "Restar",
  "+": "Sumar",
  "%": "Porcentaje",
  ",": "Separador decimal",
  "=": "Calcular resultado",
};

export default function FloatingCalculator() {
  const [state, setState] = useState(initialState);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [interaction, setInteraction] = useState<"move" | "resize" | null>(
    null,
  );
  const floating = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    frame: CalculatorFrame;
    corner?: CalculatorCorner;
    active: boolean;
  } | null>(null);
  const suppressClick = useRef(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const wasOpen = useRef(state.open);
  useEffect(() => {
    try {
      if (!interaction) localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      /* The calculator still works without storage. */
    }
    if (state.open && !wasOpen.current) {
      input.current?.focus();
      input.current?.select();
    }
    if (!state.open && wasOpen.current) launcher.current?.focus();
    wasOpen.current = state.open;
  }, [state, interaction]);
  const currentFrame = (): CalculatorFrame | null => {
    const bounds = floating.current?.getBoundingClientRect();
    return bounds
      ? {
          x: bounds.left,
          y: bounds.top,
          width: bounds.width,
          height: bounds.height,
        }
      : null;
  };
  const applyFrame = (frame: CalculatorFrame) =>
    setState((value) => ({
      ...value,
      position: { x: frame.x, y: frame.y },
      size: { width: frame.width, height: frame.height },
    }));
  useLayoutEffect(() => {
    if (!state.open) return;
    const adjust = () =>
      setState((value) => {
        const bottom = window.innerWidth <= 650 ? 100 : 20;
        const fitted = fitCalculatorFrame(
          {
            x: value.position?.x ?? 8,
            y: value.position?.y ?? 8,
            ...(value.size ?? defaultCalculatorSize),
          },
          {
            width: window.innerWidth - (value.position ? 0 : 8),
            height: window.innerHeight - (value.position ? 0 : bottom - 8),
          },
        );
        const position = value.position ? { x: fitted.x, y: fitted.y } : null;
        if (
          value.size?.width === fitted.width &&
          value.size?.height === fitted.height &&
          value.position?.x === position?.x &&
          value.position?.y === position?.y
        )
          return value;
        return {
          ...value,
          position,
          size: { width: fitted.width, height: fitted.height },
        };
      });
    adjust();
    const observer = new ResizeObserver(adjust);
    if (floating.current) observer.observe(floating.current);
    window.addEventListener("resize", adjust);
    window.visualViewport?.addEventListener("resize", adjust);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", adjust);
      window.visualViewport?.removeEventListener("resize", adjust);
    };
  }, [state.open]);
  const startDrag = (
    event: PointerEvent<HTMLElement>,
    corner?: CalculatorCorner,
  ) => {
    if (!event.isPrimary || event.button !== 0) return;
    if (!corner && (event.target as Element).closest("[data-resize-corner]"))
      return;
    const frame = currentFrame();
    if (!frame) return;
    suppressClick.current = false;
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      frame,
      corner,
      active: !!corner,
    };
    if (corner) {
      event.preventDefault();
      event.stopPropagation();
      floating.current?.setPointerCapture(event.pointerId);
      setInteraction("resize");
    }
  };
  const endDrag = () => {
    const current = drag.current;
    drag.current = null;
    if (current?.active) {
      suppressClick.current = true;
      setTimeout(() => {
        suppressClick.current = false;
      }, 100);
    }
    if (current && floating.current?.hasPointerCapture(current.pointerId))
      floating.current.releasePointerCapture(current.pointerId);
    setInteraction(null);
  };
  useEffect(() => {
    const move = (event: globalThis.PointerEvent) => {
      const current = drag.current;
      if (!current || current.pointerId !== event.pointerId) return;
      const dx = event.clientX - current.startX,
        dy = event.clientY - current.startY;
      if (!current.active && Math.hypot(dx, dy) < 5) return;
      if (!current.active) {
        current.active = true;
        floating.current?.setPointerCapture(event.pointerId);
        setInteraction("move");
      }
      event.preventDefault();
      const viewport = { width: window.innerWidth, height: window.innerHeight };
      applyFrame(
        current.corner
          ? resizeCalculatorFrame(
              current.frame,
              current.corner,
              dx,
              dy,
              viewport,
            )
          : fitCalculatorFrame(
              {
                ...current.frame,
                x: current.frame.x + dx,
                y: current.frame.y + dy,
              },
              viewport,
            ),
      );
    };
    const finish = (event: globalThis.PointerEvent) => {
      if (drag.current?.pointerId === event.pointerId) endDrag();
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
    };
  }, []);
  const moveWithKeys = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Home") {
      event.preventDefault();
      event.stopPropagation();
      setState((value) => ({ ...value, position: null }));
      return;
    }
    if (
      !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    const bounds = currentFrame();
    if (!bounds) return;
    const step = event.shiftKey ? 40 : 10;
    const fitted = fitCalculatorFrame(
      {
        ...bounds,
        x:
          bounds.x +
          (event.key === "ArrowLeft"
            ? -step
            : event.key === "ArrowRight"
              ? step
              : 0),
        y:
          bounds.y +
          (event.key === "ArrowUp"
            ? -step
            : event.key === "ArrowDown"
              ? step
              : 0),
      },
      { width: window.innerWidth, height: window.innerHeight },
    );
    applyFrame(fitted);
  };
  const resizeWithKeys = (
    event: KeyboardEvent<HTMLButtonElement>,
    corner: CalculatorCorner,
  ) => {
    if (
      !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    const frame = currentFrame();
    if (!frame) return;
    const step = event.shiftKey ? 40 : 10;
    applyFrame(
      resizeCalculatorFrame(
        frame,
        corner,
        event.key === "ArrowRight"
          ? step
          : event.key === "ArrowLeft"
            ? -step
            : 0,
        event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0,
        { width: window.innerWidth, height: window.innerHeight },
      ),
    );
  };
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  const hide = () => {
    endDrag();
    setState((value) => ({ ...value, open: false }));
  };
  const press = (key: string) => {
    setError("");
    setCopied(false);
    if (key === "C") {
      setState((value) => ({
        ...value,
        expression: "",
        previous: "",
        solved: false,
      }));
      return;
    }
    if (key === "backspace") {
      setState((value) => ({
        ...value,
        expression: value.expression.slice(0, -1),
        solved: false,
      }));
      return;
    }
    if (key === "=") {
      try {
        const result = calculate(state.expression || "0");
        setState((value) => ({
          ...value,
          previous: value.expression || "0",
          expression: String(result).replace(".", ","),
          solved: true,
        }));
      } catch (reason) {
        setError(
          reason instanceof Error ? reason.message : "Revisa la operación.",
        );
      }
      return;
    }
    setState((value) => {
      const expression =
        (value.solved && /^[\d,(]$/.test(key) ? "" : value.expression) + key;
      return expression.length > 120
        ? value
        : { ...value, expression, solved: false };
    });
  };
  const keyboard = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      hide();
      return;
    }
    if (event.target === input.current) {
      if (event.key === "Enter" || event.key === "=") {
        event.preventDefault();
        press("=");
      }
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^[\d.,+\-*/()%]$/.test(event.key)) {
      event.preventDefault();
      press(event.key === "." ? "," : event.key);
    } else if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      press(event.key === "Delete" ? "C" : "backspace");
    } else if (event.key === "=") {
      event.preventDefault();
      press("=");
    }
  };
  const copy = async () => {
    try {
      const result = calculate(state.expression || "0");
      await navigator.clipboard.writeText(String(result).replace(".", ","));
      setCopied(true);
    } catch {
      setError(
        "No se pudo copiar el resultado. Puedes seleccionarlo en la pantalla.",
      );
    }
  };
  return (
    <div
      ref={floating}
      className={`floating-calculator${state.open ? " is-open" : ""}${interaction ? ` is-${interaction}` : ""}`}
      style={
        state.open
          ? {
              ...(state.size ?? defaultCalculatorSize),
              ...(state.position
                ? {
                    left: state.position.x,
                    top: state.position.y,
                    bottom: "auto",
                  }
                : {}),
            }
          : undefined
      }
      onPointerDownCapture={(event) => {
        if (state.open) startDrag(event);
      }}
      onLostPointerCapture={(event) => {
        if (event.target === floating.current && drag.current) endDrag();
      }}
      onClickCapture={(event) => {
        if (suppressClick.current) {
          event.preventDefault();
          event.stopPropagation();
          suppressClick.current = false;
        }
      }}
      onDragStart={(event) => {
        if (state.open) event.preventDefault();
      }}
    >
      {state.open ? (
        <section
          className="calculator-panel"
          role="region"
          aria-label="Calculadora flotante"
          onKeyDown={keyboard}
        >
          <div className="calculator-heading">
            <Button
              type="button"
              className="calculator-drag-handle"
              aria-label="Mover calculadora"
              title="Arrastra para mover. También puedes usar las flechas; Inicio vuelve a la esquina."
              onKeyDown={moveWithKeys}
            >
              <Calculator size={18} aria-hidden="true" />
              <span>
                Calculadora<small>Zentro</small>
              </span>
            </Button>
            <Button
              type="button"
              className="calculator-icon calculator-header-copy"
              aria-label="Copiar resultado"
              title={copied ? "Resultado copiado" : "Copiar resultado"}
              onClick={copy}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
            </Button>
            <Button
              type="button"
              className="calculator-icon"
              onClick={hide}
              aria-label="Guardar calculadora"
              title="Guardar calculadora"
            >
              <Minus size={19} />
            </Button>
          </div>
          <div className="calculator-display">
            <div className="calculator-previous">
              {state.solved ? `${state.previous} =` : "TU OPERACIÓN"}
            </div>
            <input
              ref={input}
              aria-label="Operación de la calculadora"
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              maxLength={120}
              placeholder="0"
              value={state.expression}
              onChange={(event) => {
                const expression = event.target.value;
                if (expression.length <= 120 && allowed.test(expression)) {
                  setError("");
                  setCopied(false);
                  setState((value) => ({
                    ...value,
                    expression,
                    solved: false,
                  }));
                }
              }}
            />
            <div className="calculator-display-actions">
              <span className="calculator-display-status" role="status">
                {copied ? "Resultado copiado" : ""}
              </span>
              <Button
                type="button"
                className="calculator-icon"
                aria-label="Borrar último carácter"
                title="Borrar último carácter"
                onClick={() => press("backspace")}
              >
                <Delete size={18} />
              </Button>
            </div>
          </div>
          {error && (
            <p className="calculator-error" role="alert">
              {error}
            </p>
          )}
          <div className="calculator-keys">
            {keys.map((key) => (
              <Button
                type="button"
                key={key}
                aria-label={labels[key] || key}
                className={`calculator-key ${key === "=" ? "calculator-equals" : /[÷×−+]/.test(key) ? "calculator-operator" : key === "C" ? "calculator-clear" : ""}`}
                onClick={() => press(key)}
              >
                {key === "C" ? "AC" : key}
              </Button>
            ))}
          </div>
          <p className="calculator-note">
            Muévela libremente · Ajusta desde las esquinas
          </p>
          {(["nw", "ne", "sw", "se"] as const).map((corner) => (
            <Button
              key={corner}
              type="button"
              className={`calculator-resize calculator-resize-${corner}`}
              data-resize-corner={corner}
              aria-label={`Cambiar tamaño desde ${{ nw: "arriba a la izquierda", ne: "arriba a la derecha", sw: "abajo a la izquierda", se: "abajo a la derecha" }[corner]}`}
              title="Arrastra la esquina para cambiar el tamaño"
              onPointerDown={(event) => startDrag(event, corner)}
              onKeyDown={(event) => resizeWithKeys(event, corner)}
            >
              <span aria-hidden="true" />
            </Button>
          ))}
        </section>
      ) : (
        <Button
          ref={launcher}
          type="button"
          className="calculator-launcher"
          aria-label="Abrir calculadora"
          aria-expanded={false}
          onClick={() => setState((value) => ({ ...value, open: true }))}
          title="Abrir calculadora"
        >
          <Calculator size={21} aria-hidden="true" />
          <span>Calculadora</span>
        </Button>
      )}
    </div>
  );
}
