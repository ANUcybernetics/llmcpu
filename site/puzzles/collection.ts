import witnesses from "./witnesses.json";
import { createHash } from "node:crypto";
import { manual, limits, parsePuzzle, type Spec } from "llmcpu";
import entries from "./schedule.json";
import proposals from "./proposals.json";

import staircase from "./staircase.json";
import { z } from "zod";

const authored = z
  .strictObject({
    id: z.int().positive(),
    model: z.string().min(1),
    effort: z.string().min(1),
    hint: z.string().min(1),
    example: z.string().min(1),
    initial: z.record(z.string(), z.number()),
    ops: z.record(z.string(), z.string()),
  })
  .array()
  .parse(proposals);
const designsById = new Map(authored.map((d) => [d.id, d]));
if (designsById.size !== authored.length || authored.length !== entries.length - 1)
  throw Error("Check design IDs against schedule");
export const designs = entries.map(({ id }) => {
  if (id === 1) return staircase;
  const d = designsById.get(id);
  if (!d) throw Error("Missing CPU design for #" + id);
  return d;
});
function build(
  par: number,
  id: number,
  date: string,
  name: string,
  text: string,
  spec: Spec,
  source: string,
  designer = "Hand-written demo",
) {
  return parsePuzzle({
    par,
    id,
    date,
    version: 1,
    name,
    challenge: { output: Array.from(text, (c) => c.charCodeAt(0)), halt: true },
    spec,
    limits,
    manual: manual(spec),
    designer,
    source,
    provenanceUrl: id ? "api/design-" + id + ".json" : "about/",
  });
}
export const demo = build(
  10,
  0,
  "2026-12-15",
  "Carbon copy",
  "HELLO",
  {
    version: 1,
    initial: { A: 0 },
    ops: { "10 xx": "A=xx", "2n": "A=A+n", "3n": "A=A-n", "4n": "repeat", ff: "halt" },
  },
  "Test fixture",
);

export const collection = entries.map(({ id, date, name, target }, i) => {
  const par = witnesses[i].hex.split(" ").length;
  const design = designs[i];
  if ("raw" in design) {
    const raw = JSON.parse(design.raw);
    return build(
      par,
      id,
      date,
      name,
      target,
      {
        version: 1,
        initial: { A: Number(raw.initial), B: Number(raw.second) },
        ops: {
          "10 xx": "A=xx",
          "2n": raw["2n"],
          "3n": raw["3n"],
          "40": "out=A",
          "50": raw["50"],
          ff: "halt",
        },
      },
      design.prompt.split('"')[1],
      design.modelName + " + llmcpu",
    );
  }
  const { initial, ops, model, effort } = design;
  const nameOfModel = model === "gpt-6.3-astra" ? "GPT-6.3 Astra" : model;
  return build(
    par,
    id,
    date,
    name,
    target,
    { version: 1, initial, ops },
    "Original CPU and target by Astra",
    nameOfModel + " · " + effort + " effort",
  );
});
export const guides = Object.fromEntries(
  collection.map((p, i) => {
    const d = designs[i];
    return [
      p.id,
      "raw" in d
        ? { credit: d.modelName + " · thinking off" }
        : { credit: p.designer, hint: d.hint, example: d.example },
    ];
  }),
);
export const index = {
  version: 1,
  puzzles: collection.map((p) => ({
    id: p.id,
    date: p.date,
    path: p.id + ".json",
    hash: createHash("sha256").update(JSON.stringify(p)).digest("hex"),
  })),
};
