import { describe, expect, it } from "vitest";
import {
  type CalculatorKey,
  calculatorState,
  completeExpression,
  evaluate,
  formatExpression,
  hasOperation,
  pressKey,
} from "./calculator";

const press = (keys: string | CalculatorKey[], from = calculatorState(null)) =>
  (typeof keys === "string" ? ([...keys] as CalculatorKey[]) : keys).reduce(pressKey, from);

const result = (expression: string) => {
  const outcome = evaluate(expression);
  return outcome && "value" in outcome ? outcome.value : outcome;
};

describe("evaluate", () => {
  it("keeps decimals exact", () => {
    expect(result("0.1+0.2")).toBe(0.3);
    expect(result("1.1*3")).toBe(3.3);
    expect(result("100*1.2")).toBe(120);
    expect(result("1234567.89*100")).toBe(123_456_789);
    expect(result("2/3")).toBe(0.666666666667);
  });

  it("does × and ÷ first and honours parentheses", () => {
    expect(result("2+3*4")).toBe(14);
    expect(result("(2+3)*4")).toBe(20);
    expect(result("10-4-3")).toBe(3);
    expect(result("5*-2")).toBe(-10);
    expect(result("5--3")).toBe(8);
  });

  it("reads percentages the way a till does", () => {
    expect(result("1000+20%")).toBe(1200);
    expect(result("1000-10%")).toBe(900);
    expect(result("1000*20%")).toBe(200);
    expect(result("20%")).toBe(0.2);
    expect(result("100+50+10%")).toBe(165);
  });

  it("ignores what is not finished yet", () => {
    expect(result("12+")).toBe(12);
    expect(result("2*(3+")).toBe(6);
    expect(result("")).toBeNull();
    expect(result("-")).toBeNull();
    expect(completeExpression("2*(3+4*")).toBe("2*(3+4)");
  });

  it("says why there is no result", () => {
    expect(result("1/0")).toEqual({ error: "division" });
    expect(result("1/(2-2)")).toEqual({ error: "division" });
    expect(result("999999999999999*999999999999999")).toEqual({ error: "range" });
  });
});

describe("pressKey", () => {
  it("builds an expression", () => {
    expect(press("1250.5*1.2").expression).toBe("1250.5*1.2");
    expect(press("007").expression).toBe("7");
    expect(press("1..5").expression).toBe("1.5");
    expect(press(".5").expression).toBe("0.5");
  });

  it("replaces operators instead of piling them up", () => {
    expect(press("5+*").expression).toBe("5*");
    expect(press("5*-").expression).toBe("5*-");
    expect(press("5*-+").expression).toBe("5+");
    expect(press("+").expression).toBe("");
    expect(press("-5").expression).toBe("-5");
    expect(press("5.+").expression).toBe("5+");
  });

  it("continues a result with an operator and replaces it with a digit", () => {
    const loaded = calculatorState(1250.5);
    expect(press("+5", loaded).expression).toBe("1250.5+5");
    expect(press("7", loaded).expression).toBe("7");
    expect(press(["backspace"], loaded).expression).toBe("1250.");
  });

  it("deletes from a result as it is shown", () => {
    const third = { expression: "0.333333333333", settled: true };
    expect(press(["backspace"], third).expression).toBe("0.3333333");
    expect(press(["backspace"], { expression: "-0.666666666667", settled: true }).expression).toBe(
      "-0.6666666",
    );
  });

  it("opens and closes parentheses", () => {
    expect(press(["2", "parens", "3", "+", "1", "parens"]).expression).toBe("2*(3+1)");
    expect(press([")"]).expression).toBe("");
    expect(press(["(", "2", ")", "5"]).expression).toBe("(2)*5");
  });

  it("toggles the sign of the last number", () => {
    expect(press(["5", "sign"]).expression).toBe("-5");
    expect(press(["5", "sign", "sign"]).expression).toBe("5");
    expect(press(["8", "+", "3", "sign"]).expression).toBe("8-3");
    expect(press(["8", "-", "3", "sign"]).expression).toBe("8+3");
    expect(press(["8", "*", "3", "sign"]).expression).toBe("8*-3");
    expect(press(["sign", "4"]).expression).toBe("-4");
  });
});

describe("display", () => {
  it("writes expressions with the separators", () => {
    expect(formatExpression("1250.5*1.2-10%")).toBe("1.250,5 × 1,2 − 10%");
    expect(formatExpression("-5*(-2+1.)")).toBe("−5 × (−2 + 1,)");
    expect(formatExpression("1000", { decimalSeparator: ".", groupSeparator: "," })).toBe("1,000");
    expect(formatExpression("0.999999999999", {}, 8)).toBe("1");
  });

  it("knows a lone number from a calculation", () => {
    expect(hasOperation("-5")).toBe(false);
    expect(hasOperation("5+")).toBe(false);
    expect(hasOperation("5+1")).toBe(true);
    expect(hasOperation("5%")).toBe(true);
    expect(calculatorState(1e-7).expression).toBe("0.0000001");
  });
});
