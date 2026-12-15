#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { parsePuzzle, loadPuzzle, share, execute, printable, baseURL } from "llmcpu";
const integer = /^\d+$/;
async function main() {
  const {
    values,
    positionals: [command = "today", input, ...extra],
  } = parseArgs({
    allowPositionals: true,
    options: {
      json: { type: "boolean" },
      trace: { type: "boolean" },
      id: { type: "string" },
      file: { type: "string" },
    },
  });
  const id = command === "show" ? input : values.id;
  const run = command === "run" || command === "share";
  if (
    extra.length ||
    (!run && !["today", "show"].includes(command)) ||
    (run && !input) ||
    (command === "today" && input) ||
    (id !== undefined && !integer.test(id)) ||
    (id && values.file) ||
    (command === "show" && values.id)
  )
    throw Error(
      "Usage: llmcpu today | show [ID] | run HEX | share HEX [--id ID | --file PATH] [--json] [--trace]",
    );
  const base = process.env.LLMCPU_BASE ?? baseURL;
  const p = values.file
    ? parsePuzzle(JSON.parse(await readFile(values.file, "utf8")))
    : await loadPuzzle(id === undefined ? undefined : Number(id), base);
  let result = p;
  let text =
    "#" +
    p.id +
    " " +
    p.name +
    " · " +
    p.date +
    " UTC\nPrint " +
    JSON.stringify(printable(p.challenge.output)) +
    " and halt.\n" +
    p.manual;
  if (run) {
    const r = execute(p, input, values.trace);
    if (!r.passed) process.exitCode = 1;
    text =
      command === "share"
        ? share(p, r, base)
        : [
            r.passed ? "Solved" : "Unsolved",
            r.reason + " at PC " + r.pc,
            JSON.stringify(printable(r.output)),
            r.bytes + " bytes · " + r.steps + " instructions",
            ...(r.trace ?? []).map((x) => JSON.stringify(x)),
          ].join("\n");
    result = command === "share" ? { passed: r.passed, text } : r;
  }
  console.log(values.json ? JSON.stringify(result) : text);
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 2;
});
