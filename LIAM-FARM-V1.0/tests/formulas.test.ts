import { describe, expect, it } from "vitest";
import { calculate, formulas, planting, slots } from "../lib/formulas";
import { evaluate } from "../lib/expression";
const cases: [(number | string)[], number | string][] = [
  [[12, 1.2], 14.4],
  [[12, 1.2, 0.25], 3.6],
  [[5, 17], 85],
  [[50, 0.3, 0.4], 416],
  [[1, 0.2, 0.2, 0.3], 3],
  [[2, 0.25, 0.25, 0.5], 4],
  [[4, 12], 48],
  [[36, 100], 0.6],
  [[12, 0.5], 55],
  [[36, 48], 75],
  [[25, 3], 75],
  [[71, 100], 71],
  [[100, 91], 110],
  [[101, 10], 11],
  [[250, 20], 5],
  [[20, 80], 250],
  [[150, 72], 3],
  [[17, 2], 9],
  [[80, 125], 64],
  [[72, 50], 3.6],
  [[80, 25], 20],
  [[101, 50], 3],
  [[200, 250], 5],
  [[15, 100], 1.5],
  [[25, 46], 11.5],
  [[25, 20], 5],
  [[25, 10], 2.5],
  [[50, 12, 8, 10], 15],
  [[2.5, 24], 60],
  [[3.5, 10000], 35000],
  [[24, 5], 120],
  [[48, 6], 8],
  [[60, 8], 7.5],
  [[4.5, 1.2], 5.4],
  [[8, 5], 3],
  [[35, 40, 80], 1120],
  [[2, 3, 1.5], 9000],
  [[2, 1], Math.PI * 1000],
  [["2024-02-28", "2024-03-01"], 2],
  [["2024-02-28", 2], "2024-03-01"],
  [[81, 100], 81],
  [[19, 100], 19],
  [[75, 0.7], 52.5],
  [[30, 24], 1.25],
  [[56, 80], 0.7],
  [[12, 80], 15],
  [[80, 60], 25],
  [[150, 50], 300],
  [[250000, 500000], 750000],
  [[150, 6000], 900000],
  [[900000, 750000], 150000],
  [[900000, 750000], 20],
  [[900000, 750000], 1.2],
  [[900000, 750000], 0.2],
  [[750000, 150], 5000],
  [[10000, 6000, 2500], 3],
  [[750000, 150], 5000],
  [[900000, 750000], 16.666666666666668],
  [[900000, 750000, 50], 3000],
  [[1200000, 200000, 5], 200000],
];
describe("registri rumus", () => {
  it("contains 60 distinct formulas", () =>
    expect(new Set(formulas.map((x) => x.id)).size).toBe(60));
  cases.forEach(([input, expected], i) =>
    it(`${i + 1}. ${formulas[i].name}`, () => {
      const result = calculate(i + 1, input.map(String));
      if (typeof expected === "number") expect(result).toBeCloseTo(expected, 8);
      else expect(result).toBe(expected);
    }),
  );
  it("rejects invalid percentages, missing values, negatives, and zero divisors", () => {
    for (const [id, v] of [
      [13, ["12", "101"]],
      [32, ["12", "0"]],
      [1, ["", "5"]],
      [1, ["-2", "5"]],
    ] as const)
      expect(() => calculate(id, [...v])).toThrow();
  });
  it("counts inclusive exact endpoints and handles margins larger than the bed", () => {
    expect(slots(1, 0.2, 0.2, 0.3)).toBe(3);
    expect(slots(1, 0.6, 0.6, 0.3)).toBe(0);
  });
  it("separates seed probabilities and rounds purchases up", () => {
    expect(
      planting([
        2, 1, 2, 0.4, 0.5, 0.1, 0.1, 0.25, 0.25, 2, 1, 80, 90, 10, 50, 1, 20,
        5000, 20,
      ]),
    ).toMatchObject({
      rows: 3,
      columns: 4,
      total: 24,
      direct: 48,
      population: 24,
      reserve: 3,
      seeds: 38,
      losses: 11,
      trays: 1,
      remaining: 12,
      packages: 2,
      cost: 10000,
    });
  });
});
describe("ekspresi kustom", () => {
  it("handles parentheses and operator precedence", () =>
    expect(evaluate("a + (b * 3) / -2", { a: 10, b: 4 })).toBe(4));
  it.each([
    "globalThis.alert(1)",
    "constructor",
    "1/0",
    "a=9",
    "(1",
    "1 2",
    "1e50",
    "1+".repeat(200),
  ])("rejects %s", (expression) =>
    expect(() => evaluate(expression, {})).toThrow(),
  );
});
