import { describe, it, expect } from "vitest";
import {
  current,
  decode,
  execute,
  parse,
  parsePuzzle,
  reset,
  score,
  share,
  step,
  validate,
  type Spec,
} from "llmcpu";
import { demo, collection, index, guides, designs } from "../puzzles/collection";
import witnesses from "../puzzles/witnesses.json";

import { prediction } from "../src/app/inventor";
import { search } from "../tools/search";
const hello = "10 48 40 33 40 27 41 23 40 ff";
describe("Carbon copy", () => {
  it("scores the worked examples", () => {
    const win = execute(demo, hello, true);
    expect(win).toMatchObject({ passed: true, steps: 9, bytes: 10, pc: 9, reason: "halt" });
    expect(win.trace?.[0]).toMatchObject({ at: 0, pc: 2, registers: { A: 72 }, fetched: [16, 72] });
    expect(execute(demo, hello.replace("41", "40 40"))).toMatchObject({
      passed: true,
      steps: 10,
      bytes: 11,
    });
    expect(execute(demo, hello.replace("41", "40")).row).toEqual([
      "exact",
      "exact",
      "exact",
      "misplaced",
      "missing",
      "exact",
    ]);
    expect(execute(demo, hello.slice(0, -2))).toMatchObject({
      passed: false,
      reason: "invalid fetch",
      pc: 9,
      steps: 8,
    });
    expect(execute(demo, hello + " 00").bytes).toBe(11);
    expect(share(demo, win)).not.toContain(hello);
    expect(
      score([65, 66, 67], { ...reset(demo.spec), output: [66, 66, 65], reason: "halt" }),
    ).toEqual(["wrong", "exact", "misplaced", "exact"]);
  });
  it("rejects malformed hex and truncated operands", () => {
    for (const value of ["", "f f", "0?", "ff0", "00".repeat(257)])
      expect(() => parse(value)).toThrow();
    expect(parse("FF00\n  aB")).toEqual(Uint8Array.of(255, 0, 171));
    expect(execute(demo, "10")).toMatchObject({ reason: "missing operand", steps: 0, pc: 0 });
    expect(execute(demo, "00")).toMatchObject({ reason: "unknown opcode", steps: 0 });
    expect(execute(demo, "10 ff 2f 40 3f 40 ff").output).toEqual([14, 255]);
  });
  it("enforces both limits atomically", () => {
    expect(execute(demo, "20".repeat(255) + "ff")).toMatchObject({ reason: "halt", steps: 256 });
    expect(execute(demo, "20".repeat(256))).toMatchObject({
      reason: "step limit",
      steps: 256,
      pc: 256,
    });
    const r = execute(demo, "4f4f4f4e41");
    expect(r.output.length).toBe(63);
    expect(r.reason).toBe("output limit");
    expect(execute(demo, "4f4f4f4fff").reason).toBe("halt");
    const loop = { ...demo.spec, initial: { A: 0, B: 1 }, ops: { "00 xx": "jump", ff: "halt" } };
    expect(execute({ ...demo, spec: loop }, "0000").reason).toBe("step limit");
    expect(execute({ ...demo, spec: loop }, "0001").pc).toBe(1);
  });
  it("rejects overlapping, ambiguous and invalid specs", () => {
    const bad: Spec["ops"][] = [
      { "20": "A=1" },
      { "11": "A=B" },
      { "12": "A=n" },
      { "13": "A=256" },
      { "14": "A=1 A=2" },
      { "15": "halt A=1" },
      { "16": "A=xx" },
    ];
    for (const ops of bad)
      expect(() => validate({ ...demo.spec, ops: { ...demo.spec.ops, ...ops } })).toThrow();
    expect(() => parsePuzzle({ ...demo, version: 2 })).toThrow();
    expect(() => parsePuzzle({ ...demo, manual: "" })).toThrow();
  });
  it("finds a working short program", () => {
    const solution = search({ ...demo, challenge: { output: [65, 65], halt: true } });
    expect(
      execute({ ...demo, challenge: { output: [65, 65], halt: true } }, solution!).passed,
    ).toBe(true);
  });
});
it("publishes a contiguous UTC schedule", () => {
  const list = index.puzzles;
  expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
  expect(current(list, "2000-01-01")).toBeUndefined();
  expect(current(list, "2099-01-01")).toBe(list.at(-1));
  for (const [i, p] of list.entries()) {
    expect(current(list, p.date)).toBe(p);
    if (i) expect(Date.parse(p.date) - Date.parse(list[i - 1].date)).toBe(86400000);
  }
});
it("preserves Staircase and its original CPU credit", () => {
  expect(guides[demo.id]).toBeUndefined();
  const p = collection[0];
  expect(guides[p.id].credit).toBe("Qwen3 0.6B · thinking off");
  expect(designs[0]).toMatchObject({ model: "Qwen3-0.6B-q4f32_1-MLC", thinking: false });
  expect(index.puzzles[0].hash).toBe(
    "8e22b76c0d5d29e87b80e3e56c350f2ec433cd795a5be68c65247e292f55d65f",
  );
});
it("replays every witness and manual example", () => {
  expect(witnesses.length).toBe(collection.length);
  expect(designs.length).toBe(collection.length);
  for (const [i, p] of collection.entries()) {
    expect(parse(witnesses[i].hex).length).toBe(p.par);
    const run = execute(p, witnesses[i].hex, true);
    expect(run.passed, p.name).toBe(true);
    expect(Math.max(...run.trace!.map((row) => row.at + row.fetched.length)), p.name).toBe(p.par);
    const d = guides[p.id];
    const example = execute(p, d.example ?? "10 21 40 ff");
    expect(example, p.name).toMatchObject({ passed: false, reason: "halt" });
    expect(example.output.length).toBeGreaterThan(0);
    if (p.id > 1 && p.id <= 30) {
      expect(guides[p.id].credit).toBe("GPT-6.3 Astra · medium effort");
      expect(d.hint).toBeTruthy();
      expect(designs[i]).toMatchObject({ id: p.id, model: "gpt-6.3-astra", effort: "medium" });
    }
    const bytes = parse(witnesses[i].hex);
    let s = reset(p.spec);
    while (!s.reason) {
      expect(decode(p.spec, bytes, s.pc).fault).toBeUndefined();
      s = step(p.spec, bytes, s);
    }
    expect(s.output).toEqual(p.challenge.output);
  }
});
it("lets Trapdoor execute the operand it loaded on the first visit", () => {
  const result = execute(collection[23], witnesses[23].hex, true);
  expect(result.trace?.map((row) => row.at)).toEqual([0, 2, 3, 1, 2, 3, 5]);
});
it("keeps incorrect processor predictions and rejects malformed replies", async () => {
  const p = collection[0],
    state = reset(p.spec);
  const ask = (text: string) =>
    prediction(
      {
        id: "mock",
        async complete(messages) {
          expect(JSON.stringify(messages)).not.toContain("ALPHA");
          return { text };
        },
      },
      p,
      parse("ff"),
      state,
    );
  const wrong = { pc: 2, registers: { A: 10, B: 10 }, appended: [88], status: "continue" };
  await expect(ask(JSON.stringify(wrong))).resolves.toEqual(wrong);
  await expect(ask("{}")).rejects.toThrow();
});
