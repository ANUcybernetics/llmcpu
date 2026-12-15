import witnesses from "./witnesses.json";
import { createHash } from "node:crypto";
import { manual, limits, parsePuzzle, type Spec } from "llmcpu";
import entries from "./schedule.json";
import proposals from "./proposals.json";

function build(
  par: number,
  id: number,
  date: string,
  name: string,
  text: string,
  spec: Spec,
  source: string,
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
    designer: id ? "Qwen3 0.6B + llmcpu" : "Hand-written demo",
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
  const proposal = proposals[i];
  const raw = JSON.parse(proposal.raw);
  const { initial, second } = raw;
  const special = raw["50"].includes("jump") ? "50 xx" : "50";
  return build(
    witnesses[i].hex.split(" ").length,
    id,
    date,
    name,
    target,
    {
      version: 1,
      initial: { A: Number(initial), B: Number(second) },
      ops: {
        "10 xx": "A=xx",
        "2n": raw["2n"],
        "3n": raw["3n"],
        "40": "out=A",
        [special]: raw["50"],
        ff: "halt",
      },
    },
    proposal.prompt.split('"')[1],
  );
});
export const index = {
  version: 1,
  puzzles: collection.map((p) => ({
    id: p.id,
    date: p.date,
    path: p.id + ".json",
    hash: createHash("sha256").update(JSON.stringify(p)).digest("hex"),
  })),
};
