import { describe, expect, it } from "vitest";
import {
  describeAnswer,
  validateAnswer,
  type AnswerKind,
  type AnswerValue,
  type Question,
} from "../src/index";

const opt = (value: string, extra: Record<string, unknown> = {}) => ({
  value,
  label: value.toUpperCase(),
  ...extra,
});

const hood = (value: string, city = "Mumbai") =>
  opt(value, {
    area: { kind: "neighbourhood", city, lat: null, lng: null, subtitle: null, looking: null },
  });

function q(answerKind: AnswerKind, over: Partial<Question> = {}): Question {
  return {
    key: "k",
    sortOrder: 1,
    prompt: "p",
    helper: null,
    ack: null,
    placeholder: null,
    answerKind,
    comparator: "none",
    options: [opt("a"), opt("b")],
    ordinalMin: null,
    ordinalMax: null,
    askedOf: [],
    ...over,
  };
}

const cases: Record<AnswerKind, { q: Question; good: unknown; bad: unknown }> = {
  single_choice: { q: q("single_choice"), good: { choice: "a" }, bad: { choice: "zzz" } },
  multi_choice: { q: q("multi_choice"), good: { choices: ["a", "b"] }, bad: { choices: ["a", "zzz"] } },
  scale: { q: q("scale", { ordinalMin: 1, ordinalMax: 5 }), good: { value: 3 }, bad: { value: 9 } },
  range: { q: q("range"), good: { min: 10000, max: 20000 }, bad: { min: 20000, max: 10000 } },
  free_text: { q: q("free_text"), good: { text: "hello" }, bad: { text: "   " } },
  area_multi: {
    q: q("area_multi", { options: [hood("x"), hood("y")] }),
    good: { areas: ["x", "y"] },
    bad: { areas: ["x", "nope"] },
  },
};

describe("validateAnswer", () => {
  for (const [kind, c] of Object.entries(cases)) {
    it(`accepts a valid ${kind}`, () => {
      const r = validateAnswer(c.q, c.good);
      expect(r.ok).toBe(true);
    });
    it(`rejects an invalid ${kind}`, () => {
      const r = validateAnswer(c.q, c.bad);
      expect(r.ok).toBe(false);
    });
  }
});

describe("describeAnswer", () => {
  it("formats a budget range", () => {
    const v: AnswerValue = { min: 15000, max: 25000 };
    expect(describeAnswer(q("range"), v)).toBe("₹15–25k");
  });
});
