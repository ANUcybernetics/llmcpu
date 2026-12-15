import { it, expect } from "vitest";
import { execute } from "llmcpu";
import { demo } from "../puzzles/collection";
import { actions, lesson } from "../src/app/lesson";
const path = ["10 48", "40", "33", "40", "27", "41", "23", "40", "ff"];
it("offers a playable path through HELLO with both ways of printing LL", () => {
  for (const steps of [path, path.flatMap((x) => (x === "41" ? ["40", "40"] : [x]))]) {
    const program: string[] = [];
    for (const op of steps) {
      const view = lesson(demo, program);
      expect(view.done).toBe(false);
      expect(view.choices).toContain(op);
      for (const choice of view.choices) expect(actions.some(([key]) => key === choice)).toBe(true);
      program.push(op);
    }
    const result = lesson(demo, program);
    expect(result.done).toBe(true);
    expect(result.output).toBe("HELLO");
    expect(execute(demo, program.join(" ")).passed).toBe(true);
  }
});
it("shows the actual output of mistakes and allows a register correction", () => {
  expect(lesson(demo, ["10 40"]).choices).toContain("10 48");
  expect(lesson(demo, ["10 40", "10 48", "41"])).toMatchObject({
    done: false,
    output: "HH",
    choices: [],
  });
  expect(lesson(demo, path.slice(0, -1))).toMatchObject({ done: false, output: "HELLO" });
  expect(lesson(demo, [...path.slice(0, -1), "40"]).done).toBe(false);
});
