// Breadth-first over byte cost. Only try useful immediates for loads.
// No branches or data reads, so equal registers, PC and matched prefix are interchangeable.
import { dump, reset, step, type Puzzle, type State } from "llmcpu";
export function search(p: Puzzle, budget = 50000) {
  const goal = p.challenge.output;
  const candidates: number[][] = [];
  for (const [key, e] of Object.entries(p.spec.ops)) {
    if (e.includes("jump")) continue;
    for (let n = 0; n < (key.includes("n") ? 16 : 1); n++) {
      const op = parseInt(key.replace("n", n.toString(16)), 16);
      if (key.includes("xx")) for (const v of new Set(goal)) candidates.push([op, v]);
      else candidates.push([op]);
    }
  }
  type Path = { s: State; bytes: number[] };
  const queues: Path[][] = Array.from({ length: 257 }, () => []);
  queues[0].push({ s: reset(p.spec), bytes: [] });
  const program = new Uint8Array(256);
  for (const [pc, paths] of queues.entries()) {
    const seen = new Set<string>();
    for (const { s, bytes } of paths
      .toSorted((a, b) => b.s.output.length - a.s.output.length)
      .slice(0, 800)) {
      if (s.reason === "halt") return dump(bytes);
      const key = [s.output.length, ...Object.values(s.registers)].join();
      if (seen.has(key)) continue;
      seen.add(key);
      if (--budget < 0) return undefined;
      for (const op of candidates) {
        if (pc + op.length > 256) continue;
        program.set(op, pc);
        const next = step(p.spec, program, s);
        if (next.output.length > goal.length || next.output.some((v, i) => v !== goal[i])) continue;
        if (next.reason && (next.reason !== "halt" || next.output.length !== goal.length)) continue;
        if (
          !next.reason &&
          next.output.length === s.output.length &&
          op.length === 2 &&
          op[1] !== goal[s.output.length]
        )
          continue;
        queues[pc + op.length].push({ s: next, bytes: [...bytes, ...op] });
      }
    }
    paths.length = 0;
  }
  return undefined;
}
