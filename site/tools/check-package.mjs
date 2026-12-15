import { spawnSync, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const dir = mkdtempSync("node_modules/.llmcpu-");
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
try {
  execFileSync("tar", ["xzf", "dist/llmcpu-0.1.0.tgz", "-C", dir]);
  const { execute, parsePuzzle } = await import(resolve(dir, "package/lib/index.js"));
  const manifest = read("dist/api/index.json");
  const witnesses = read("puzzles/witnesses.json");
  for (const [i, entry] of manifest.puzzles.entries()) {
    const file = "dist/api/" + entry.path;
    assert.equal(createHash("sha256").update(readFileSync(file)).digest("hex"), entry.hash);
    const puzzle = parsePuzzle(read(file));
    for (const input of [witnesses[i].hex, "10", "00", "ff"]) {
      const expected = execute(puzzle, input, true);
      const result = spawnSync(
        process.execPath,
        [dir + "/package/cli.mjs", "run", input, "--file", file, "--json", "--trace"],
        { encoding: "utf8" },
      );
      assert.equal(result.status, expected.passed ? 0 : 1, result.stderr);
      assert.deepEqual(JSON.parse(result.stdout), JSON.parse(JSON.stringify(expected)));
    }
  }
  console.log("Verified packed CLI and JSON for " + manifest.puzzles.length + " puzzles.");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
