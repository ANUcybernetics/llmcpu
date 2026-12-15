import { collection } from "../puzzles/collection";
import { search } from "./search";
import { execute, printable } from "llmcpu";
for (const p of collection) {
  if (process.argv[2] && p.id !== Number(process.argv[2])) continue;
  const solution = search(p, 18000);
  if (solution && !execute(p, solution).passed) throw Error("Invalid witness");
  console.log(p.id, p.name, printable(p.challenge.output), solution ?? "-");
}
