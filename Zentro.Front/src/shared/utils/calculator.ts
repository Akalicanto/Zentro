/** Parses arithmetic only. Never executes JavaScript or accesses profile data. */
export function calculate(expression: string): number {
  const source = expression
    .replace(/\s/g, "")
    .replaceAll(",", ".")
    .replaceAll("×", "*")
    .replaceAll("÷", "/")
    .replaceAll("−", "-");
  if (!source || source.length > 120)
    throw Error("Introduce una operación de hasta 120 caracteres.");
  let index = 0;
  const finite = (value: number) => {
    if (!Number.isFinite(value))
      throw Error("El resultado es demasiado grande.");
    return value;
  };
  const primary = (): number => {
    let value: number;
    if (source[index] === "+" || source[index] === "-") {
      const sign = source[index++];
      return finite((sign === "-" ? -1 : 1) * primary());
    }
    if (source[index] === "(") {
      index++;
      value = addition();
      if (source[index++] !== ")") throw Error("Revisa los paréntesis.");
    } else {
      const number = /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i.exec(
        source.slice(index),
      );
      if (!number) throw Error("Completa la operación.");
      index += number[0].length;
      value = finite(Number(number[0]));
    }
    while (source[index] === "%") {
      value /= 100;
      index++;
    }
    return value;
  };
  const multiplication = (): number => {
    let value = primary();
    while (source[index] === "*" || source[index] === "/") {
      const operator = source[index++];
      const right = primary();
      if (operator === "/" && right === 0)
        throw Error("No se puede dividir entre cero.");
      value = finite(operator === "*" ? value * right : value / right);
    }
    return value;
  };
  const addition = (): number => {
    let value = multiplication();
    while (source[index] === "+" || source[index] === "-") {
      const operator = source[index++];
      const right = multiplication();
      value = finite(operator === "+" ? value + right : value - right);
    }
    return value;
  };
  const value = addition();
  if (index !== source.length)
    throw Error("Revisa los números y los signos de la operación.");
  // Keep a practical display precision without floating-point tails such as 0.30000000000000004.
  return Number(finite(value).toPrecision(12));
}
