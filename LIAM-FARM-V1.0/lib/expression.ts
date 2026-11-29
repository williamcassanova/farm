export function evaluate(
  expression: string,
  variables: Record<string, number>,
) {
  if (expression.length > 300) throw new Error("Ekspresi terlalu panjang.");
  const tokens =
    expression.match(/\d+(?:\.\d+)?|[a-zA-Z_][a-zA-Z_0-9]*|[()+*/-]|\S/g) || [];
  if (tokens.length > 100) throw new Error("Ekspresi terlalu kompleks.");
  let index = 0;
  function atom(): number {
    const token = tokens[index++];
    if (token === "(") {
      const value = add();
      if (tokens[index++] !== ")")
        throw new Error("Tanda kurung belum ditutup.");
      return value;
    }
    if (token === "-") return -atom();
    if (/^\d+(?:\.\d+)?$/.test(token)) return Number(token);
    if (Object.hasOwn(variables, token)) return variables[token];
    throw new Error("Variabel atau operator tidak dikenal.");
  }
  function multiply(): number {
    let value = atom();
    while (tokens[index] === "*" || tokens[index] === "/") {
      const op = tokens[index++],
        next = atom();
      value = op === "*" ? value * next : value / next;
    }
    return value;
  }
  function add(): number {
    let value = multiply();
    while (tokens[index] === "+" || tokens[index] === "-") {
      const op = tokens[index++],
        next = multiply();
      value = op === "+" ? value + next : value - next;
    }
    return value;
  }
  const answer = add();
  if (
    index !== tokens.length ||
    !Number.isFinite(answer) ||
    Math.abs(answer) > Number.MAX_SAFE_INTEGER
  )
    throw new Error("Ekspresi atau hasil tidak valid.");
  return answer;
}
