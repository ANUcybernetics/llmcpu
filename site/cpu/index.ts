import { z } from "zod";
const registerPattern = /^[A-H]$/;
const tokenSeparator = /[=+^-]/;
const space = /\s/;
const digit = /[a-f0-9]/i;
const operator = /([+^-])/;

export const hex = (v: number) => v.toString(16).padStart(2, "0");
export const dump = (bytes: ArrayLike<number>) => Array.from(bytes, hex).join(" ");
export const printable = (bytes: number[]) =>
  bytes.map((x) => (x >= 32 && x <= 126 ? String.fromCharCode(x) : "\\x" + hex(x))).join("");
export const limits = { program: 256, steps: 256, output: 64 } as const;
const byte = z.int().min(0).max(255);
const atom = "(?:[A-H]|PC|n|xx|0|[1-9][0-9]?|1[0-9]{2}|2[0-4][0-9]|25[0-5])";
const effect = new RegExp(
  "^(?:halt|repeat|jump|(?:[A-H]|out)=" + atom + "(?:[+^-]" + atom + ")?)$",
);
const specSchema = z.strictObject({
  version: z.literal(1),
  initial: z.record(z.string().regex(registerPattern), byte),
  ops: z.record(
    z.string().regex(/^[a-f0-9][a-f0-9n]( xx)?$/),
    z
      .string()
      .max(128)
      .refine((s) => s.split(" ").every((e) => effect.test(e))),
  ),
});
export const schema = z.strictObject({
  version: z.literal(1),
  id: z.int().nonnegative(),
  date: z.iso.date(),
  name: z.string().min(1),
  par: z.int().min(1).max(256),
  designer: z.string(),
  source: z.string(),
  provenanceUrl: z.string(),
  spec: specSchema,
  manual: z.string(),
  challenge: z.strictObject({
    output: z.array(byte.min(32).max(126)).min(1).max(64),
    halt: z.literal(true),
  }),
  limits: z.strictObject({ program: z.literal(256), steps: z.literal(256), output: z.literal(64) }),
});
export type Puzzle = z.infer<typeof schema>;
export type Spec = Puzzle["spec"];
export type Reason =
  | "halt"
  | "invalid fetch"
  | "missing operand"
  | "unknown opcode"
  | "step limit"
  | "output limit";
export type State = {
  pc: number;
  registers: Record<string, number>;
  output: number[];
  steps: number;
  reason?: Reason;
};
export const reset = (s: Spec): State => ({
  pc: 0,
  registers: { ...s.initial },
  output: [],
  steps: 0,
});
export function validate(spec: Spec) {
  specSchema.parse(spec);
  const used = new Set<string>();
  for (const [key, code] of Object.entries(spec.ops)) {
    const nibble = key[1] === "n";
    for (let i = 0; i < (nibble ? 16 : 1); i++) {
      const op = nibble ? key[0] + i.toString(16) : key.slice(0, 2);
      if (used.has(op)) throw Error("Overlapping opcode " + op);
      used.add(op);
    }
    const effects = code.split(" ");
    const writes = new Set<string>();
    for (const e of effects) {
      const dest = e.split("=")[0];
      const name = dest === "repeat" ? "out" : dest;
      if (
        writes.has(name) ||
        effects.length > 10 ||
        (e === "halt" && effects.length !== 1) ||
        (e === "jump" && effects.at(-1) !== "jump")
      )
        throw Error("Conflicting effects at " + key);
      writes.add(name);
      const tokens =
        e === "jump" ? ["B", "xx"] : e === "repeat" ? ["A", "n"] : e.split(tokenSeparator);
      for (const t of tokens)
        if (
          (registerPattern.test(t) && !Object.hasOwn(spec.initial, t)) ||
          (t === "n" && !nibble) ||
          (t === "xx" && !key.endsWith(" xx"))
        )
          throw Error("Unavailable " + t + " at " + key);
    }
  }
  if (!Object.values(spec.ops).includes("halt")) throw Error("Missing halt");
}
export function describe(code: string) {
  return code
    .split(" ")
    .toSorted((a, b) => Number(b.startsWith("out=")) - Number(a.startsWith("out=")))
    .map((e) =>
      e === "repeat"
        ? "print A × (n + 1)"
        : e === "jump"
          ? "if B ≠ 0 jump to xx"
          : e
              .replace("out=", "print ")
              .replace("=", " ← ")
              .replace("^", " XOR ")
              .replace("+", " + ")
              .replace("-", " − "),
    )
    .join(", ");
}
export function rules(s: Spec) {
  return (
    ["PC = 00", ...Object.entries(s.initial).map(([r, v]) => r + " = " + hex(v))].join(" · ") +
    " (hex)."
  );
}
export const semantics =
  "n is one hex digit, xx the next byte. Formula constants are decimal. All effects read the old state together. Bytes wrap at 256. PC advances by instruction width unless jumping or halting. A jump can land on any byte. Halt keeps PC. Invalid fetch, missing operands and unknown opcodes fault. Read-only program, 1–256 bytes. Stop after 256 instructions or before exceeding 64 output bytes. Faults and excess output commit nothing.";
export function manual(s: Spec) {
  return [
    rules(s),
    ...Object.entries(s.ops).map(([key, e]) => key + "  " + describe(e)),
    semantics,
  ].join("\n");
}
export function parsePuzzle(data: unknown) {
  const p = schema.parse(data);
  validate(p.spec);
  if (p.manual !== manual(p.spec)) throw Error("Manual differs from ISA");
  return p;
}
export class InputError extends Error {
  constructor(
    message: string,
    public offset: number,
  ) {
    super(message);
  }
}
export function parse(input: string | Uint8Array) {
  if (typeof input !== "string") {
    if (!(input instanceof Uint8Array) || !input.length || input.length > 256)
      throw new InputError("Use 1–256 bytes", 0);
    return input.slice();
  }
  const bytes: number[] = [];
  for (let i = 0; i < input.length; i++) {
    if (space.test(input[i])) continue;
    if (bytes.length >= 256) throw new InputError("Maximum 256 bytes", i);
    if (!digit.test(input[i])) throw new InputError("Expected a hex digit", i);
    if (!input[i + 1] || space.test(input[i + 1])) throw new InputError("Incomplete byte", i);
    if (!digit.test(input[i + 1])) throw new InputError("Expected a hex digit", i + 1);
    bytes.push(parseInt(input.slice(i, i + 2), 16));
    i++;
  }
  if (!bytes.length) throw new InputError("Enter a program first", 0);
  return Uint8Array.from(bytes);
}
export function decode(s: Spec, bytes: Uint8Array, pc: number) {
  const op = bytes[pc];
  const h = op === undefined ? "" : hex(op);
  const key = [h, h + " xx", h[0] + "n", h[0] + "n xx"].find((k) => Object.hasOwn(s.ops, k));
  const width = key?.endsWith(" xx") ? 2 : 1;
  const fault: Reason | undefined =
    op === undefined
      ? "invalid fetch"
      : !key
        ? "unknown opcode"
        : pc + width > bytes.length
          ? "missing operand"
          : undefined;
  const code = key ? s.ops[key] : "";
  const n = op & 15,
    xx = bytes[pc + 1];
  return { key, code, n, xx, width, fault, fetched: [...bytes.subarray(pc, pc + width)] };
}
export function step(s: Spec, bytes: Uint8Array, state: State): State {
  if (state.reason) return state;
  const { pc, registers: r } = state;
  const { code, n, xx, width, fault } = decode(s, bytes, pc);
  if (fault) return { ...state, reason: fault };
  const read = (v: string) =>
    v === "PC" ? pc : v === "n" ? n : v === "xx" ? xx : (r[v] ?? Number(v));
  const registers = { ...r };
  let next = pc + width,
    output = state.output;
  for (const e of code.split(" ")) {
    if (e === "halt") next = pc;
    else if (e === "jump") {
      if (r.B !== 0) next = xx;
    } else if (e === "repeat") output = [...output, ...Array<number>(n + 1).fill(r.A)];
    else {
      const [dest, expr] = e.split("=");
      const [a, op, b] = expr.split(operator);
      const value =
        (op === "+"
          ? read(a) + read(b)
          : op === "-"
            ? read(a) - read(b)
            : op === "^"
              ? read(a) ^ read(b)
              : read(a)) & 255;
      if (dest === "out") output = [...output, value];
      else registers[dest] = value;
    }
  }
  if (output.length > 64) return { ...state, reason: "output limit" };
  const steps = state.steps + 1;
  return {
    steps,
    registers,
    output,
    pc: next,
    reason: code === "halt" ? "halt" : steps === 256 ? "step limit" : undefined,
  };
}
export function score(target: number[], state: State) {
  const remaining = target.filter((x, i) => x !== state.output[i]);
  const row = target.map((x, i) => {
    const y = state.output[i];
    if (y === undefined) return "missing";
    if (y === x) return "exact";
    const j = remaining.indexOf(y);
    if (j < 0) return "wrong";
    remaining.splice(j, 1);
    return "misplaced";
  });
  return [
    ...row,
    state.reason === "halt" && state.output.length <= target.length ? "exact" : "wrong",
  ];
}
export function execute(p: Puzzle, input: string | Uint8Array, trace = false) {
  const bytes = parse(input);
  let state = reset(p.spec);
  const history = [];
  while (!state.reason) {
    const before = state;
    state = step(p.spec, bytes, before);
    if (trace)
      history.push({
        at: before.pc,
        fetched: decode(p.spec, bytes, before.pc).fetched,
        pc: state.pc,
        registers: state.registers,
        appended: state.output.slice(before.output.length),
        reason: state.reason,
      });
  }
  const row = score(p.challenge.output, state);
  return {
    ...state,
    bytes: bytes.length,
    passed: row.every((x) => x === "exact"),
    row,
    trace: trace ? history : undefined,
  };
}
export const baseURL = "https://anucybernetics.github.io/llmcpu/";
export const permalink = (id: number, base = baseURL) =>
  new URL(id ? id + "/" : "demo/", base).href;
export function share(
  p: Puzzle,
  r: ReturnType<typeof execute>,
  base = baseURL,
  history: number[] = [],
) {
  return [
    "llmcpu " + (p.id ? "#" + p.id : "demo") + " · " + p.name,
    r.passed
      ? (history.length > 1 ? history.join(" → ") : r.bytes) +
        " bytes · " +
        r.steps +
        " instructions"
      : "Unsolved",
    permalink(p.id, base),
  ].join("\n");
}
export const manifest = z.strictObject({
  version: z.literal(1),
  puzzles: z.array(
    z.strictObject({
      id: z.int().positive(),
      date: z.iso.date(),
      path: z.string(),
      hash: z.string(),
    }),
  ),
});
export function current(
  list: z.infer<typeof manifest>["puzzles"],
  day = new Date().toISOString().slice(0, 10),
) {
  return list.findLast((p) => p.date <= day);
}
async function json(url: URL) {
  const r = await fetch(url, { cache: "no-cache" });
  if (!r.ok) throw Error(url + " returned " + r.status);
  return r.json();
}
export async function loadPuzzle(id?: number, base = baseURL) {
  const selected =
    id ?? current(manifest.parse(await json(new URL("api/index.json", base))).puzzles)?.id ?? 0;
  const p = parsePuzzle(await json(new URL("api/" + (selected || "demo") + ".json", base)));
  if (p.id !== selected) throw Error("Unexpected puzzle ID");
  return p;
}
