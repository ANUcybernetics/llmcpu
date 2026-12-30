# llmcpu design

Every day, a language model invents a computer. Can you program it?

The build brief describes the proposed daily puzzle. The browser experiment
stays at `/lab/` and is documented in [how the lab runs a program](docs/lab.md).

## The game

Everyone gets the same computer and the same small programming problem each day.
Read the manual and type a program in hex. Once it works, see how many bytes you
can shave off. A CS student should be able to learn the machine over breakfast.
An experienced programmer should have a reason to come back at lunch to beat a
friend's solution.

Two people can share a score without giving away either program. A third can
point a coding agent at the same puzzle and compare results. All three use the
same deterministic interpreter.

After solving, try **Can its inventor run it?** Give the model that designed the
machine the manual and your bytes. Watch it execute your program one instruction
at a time alongside the reference interpreter. If they disagree, you know enough
about this particular computer to work out who's wrong.

The three roles are independent. The designer proposes the ISA offline. The
programmer might be you, an agent or a search algorithm. The optional LLM
processor interprets the finished program. Only the reference interpreter scores
it.

## The first playable puzzle

Build this hand-written test fixture first. Label it as a demo and keep it out
of the numbered collection. It exercises a machine-specific trick, the scoring
rules and both execution paths without waiting for a model.

In **Carbon copy**, print `HELLO` and halt. The accumulator A and PC start at
zero. All values are bytes. The program is read-only.

| Hex     | Bytes | Effect                                            |
| ------- | ----: | ------------------------------------------------- |
| `10 xx` |     2 | Set A to xx.                                      |
| `2n`    |     1 | Add n to A, wrapping at 256.                      |
| `3n`    |     1 | Subtract n from A, wrapping at 256.               |
| `4n`    |     1 | Print A as a byte n + 1 times. A stays unchanged. |
| `ff`    |     1 | Halt.                                             |

Here n is the low nibble, 0 to 15. Advance by the instruction width unless
halting. Any other opcode faults.

```text
10 48 40 33 40 27 41 23 40 ff
```

That's 10 bytes and 9 instructions including halt. After loading H, subtract 3
to get E, add 7 to get L, print twice, then add 3 to get O. Replacing `41` with
`40 40` also works. Replacing it with a single `40` prints `HELO` and halts.
Omitting `ff` prints the right text and faults on the next fetch. Use these
cases across the browser, package and CLI tests.

## Puzzle interface

The main navigation is Today, Archive, For agents and About. Link to the lab
from About only. Keep the existing typefaces and make the program, manual and
output legible together on a laptop.

```text
llmcpu                             Today   Archive   For agents   About

#047   Carbon copy                                 Print HELLO and halt
       [designer and source]                       [how it was made]

Instruction set                    Program                         hex
10 xx   A ← xx                     10 48 40 33 40 27 41 23 40 ff
2n      A ← A + n
3n      A ← A - n                  Run    Step    Reset
4n      print A, n + 1 times       PC 09     A 4f
ff      halt                       HELLO

                                   Solved in 3 tries · 10 B · 9 steps
                                   Copy result    Can its inventor run it?
```

On a phone, stack the goal, compact manual, editor and console. Keep the manual
easy to reopen while typing. Start with an empty editor and a visible Run
button. Defer GPU detection until the player asks to run a model.

- Accept hex byte pairs in either case, contiguous or separated by whitespace
  between bytes. Highlight the first bad character or incomplete byte. Keep the
  draft intact. Show byte offsets and the current instruction on Step.
- Run starts at reset, even after stepping. Step advances a separate scratch
  execution. Reset clears that execution and output, preserving the program and
  attempt history. Editing invalidates the current execution.
- Show output as text with escaped non-printable bytes and a hex view. Report
  the exact fault and PC, or which limit ended execution. Show raw output even
  when the target is wrong.
- Use a labelled plain text editor with spellcheck and autocorrect off, actual
  buttons, keyboard operation, visible focus and an announced result. Pair
  colours with text. Provide a selectable copy fallback if clipboard access
  fails.
- Save draft, attempt rows, first solve and best solution locally per puzzle and
  version. Allow play with storage disabled. Keep solutions on the device. An
  open puzzle stays put at midnight. Offer a link to the new one.

## Scoring and sharing

Start with exact printable ASCII output plus explicit halt. Vary the strings and
the architectures. A common goal makes scores easy to read across days. Compare
byte arrays, including trailing spaces and newlines. No trimming.

Each valid Run up to the first solve counts as one attempt, including faults,
limit stops and repeated submissions. Parse errors, Step, Reset and LLM runs are
free. Save up to six rows, including the first win. After six misses show X/6
and keep playing. Save a later solve and keep X/6. After solving, rank
successful programs by total submitted bytes, then executed instructions. Count
unreachable bytes. Keep the first-solve grid when someone improves their score.

One square per target byte, then one for clean termination. Mark exact matches
green first. For the remaining positions, consume unmatched target occurrences
once each from left to right. Use yellow for a misplaced byte, red for a wrong
byte and black for missing output. The last square is green for an explicit halt
with no excess output, red otherwise. Thus a short, cleanly halted program can
have a black square followed by green. Explain the row in accessible text. A win
requires all green.

Copy a spoiler-free plain text result. This demo result shows short output, then
a missing halt, then success. When copying, fill in the absolute puzzle URL.

```text
llmcpu #047 3/6
🟩🟩🟩🟨⬛🟩
🟩🟩🟩🟩🟩🟥
🟩🟩🟩🟩🟩🟩
10 bytes · 9 instructions
<puzzle permalink>
```

Share the best successful cost, labelled as best if improved. Allow sharing
after six misses without a cost. Never include program bytes, a solution trace
or a link that opens tomorrow's puzzle. Scores are self-reported. A solver can
single-step the entire program for free.

## The executable manual

Use one versioned, declarative ISA format as the source for both the manual and
the reference interpreter. The model chooses instruction behaviour within a
small vocabulary. Document what the host supplies and what the designer chose.
Preserve the model's original proposal separately so readers can check the
attribution.

### Interpreter limits for v1

Check these limits against real designs before freezing the format. Daily
machines have their own semantics. Preserve the lab's RV32I memory map, op
grammar and recording format.

- Use 1 to 256 bytes of immutable program memory, a byte-addressed PC starting
  at 0, up to eight named 8-bit registers with declared initial values and an
  empty byte output buffer. No implicit padding. PC is an integer, so falling
  off byte 255 faults on the next fetch.
- Decode a fixed opcode or high nibble plus operand, optionally followed by one
  immediate byte. Reject overlapping encodings at publication. A branch may
  target any program byte, even an operand. Decode anew at that address.
- Specify operations as ordered effects. Start with register assignment, output
  with a bounded repeat count, absolute conditional jump and halt. Expressions
  can read registers, literals, operands and PC, and combine them with byte
  arithmetic, XOR and equality. Evaluate in order against updated registers.
  Keep PC at the fetch address until commit. Default to fall-through. Allow at
  most one control transfer, last. Halt keeps PC.
- Wrap byte arithmetic modulo 256. Use an explicit repeat encoding, e.g.
  `1 + lowNibble`, bounded to 16. Validate register references, expression
  types, depth, operation counts and all literal ranges. Reject unknown fields.
  Never evaluate model-supplied code or render it as HTML.
- Cap execution at 256 committed instructions and 64 output bytes. A halt on
  instruction 256 succeeds. Stop before a 257th fetch. A missing operand,
  unknown opcode, invalid fetch or excess output ends the run with the current
  PC and no partial effects from that instruction.
- Render the manual from the same expressions, including evaluation order,
  initial values, widths, edge cases and limits. Show a small worked example
  that doesn't solve the challenge. Test it against the interpreter.

Keep the interpreter pure. Parse and validate inputs at the boundary, expose one
step over plain data and implement Run as bounded iteration of Step. Return the
fetched bytes, before/after PC, register changes, output appended and
termination reason for each step. Make traces optional for bulk solvers.

The risk is a month of accumulator machines with different opcode numbers.
Prototype several materially different designs early. Try instructions that
exchange registers as they print, read the PC as data or change meaning with a
mode bit. Expand the vocabulary when a good design needs it. Keep old semantics
available for archived puzzles.

## Making a daily computer

Generate candidates in batches on weddle, outside the site build. A visitor can
play every published puzzle without downloading a model.

1. Give a model an input such as a JPEG, a poem or noise, the ISA vocabulary and
   a design prompt. Record exactly which bytes and representations it saw. Ask
   for a compact machine with an interesting programming constraint. Save the
   prompt, raw response, model build, sampling settings, input identity and
   generation tool version. Record retries.
2. Validate the proposal. Reject ambiguous or unsafe specs. If a human changes
   semantics, show the changes and credit the adaptation. Keep the prompt and
   response as data. Publish only redistributable inputs.
3. Choose a short target that rewards the particular machine. Find a witness
   program manually or by bounded search. Replay it through the same engine in
   CI. A witness proves solvability. Shorter solutions may exist. Keep witnesses
   out of puzzle JSON, page bundles, examples and default agent context. The
   repo is public, so anyone can find them there.
4. Have someone solve from the rendered manual alone. Reject tedious literal
   encodings, accidental spoilers, confusing manuals and near-duplicates. Prefer
   a second solution that exploits a property of the machine. Record why the
   machine is worth publishing.
5. Assign a stable integer ID and UTC date. Commit the validated spec,
   provenance, target and test witness. Generate the site and API from these
   records. Aim for a month of curated puzzles before promoting the site. Start
   by testing three contrasting designs.

Show the credited designer, source and a compact "how it was made" link on each
puzzle. Describe inputs precisely, e.g. "given the first 64 bytes of a JPEG". An
invented language from the lab may inspire a daily machine. Reimplementing it by
hand needs an explicit credit.

### Static publication

Use the existing Astro site and GitHub Pages base from
[astro.config.ts](site/astro.config.ts). All paths below are relative to that
base. Build links with the configured base, including copied URLs, CLI defaults
and static assets. Don't assume a new domain.

| Path              | Contents                                                                 |
| ----------------- | ------------------------------------------------------------------------ |
| `/`               | Today's puzzle, selected locally from the manifest by UTC date           |
| `/47/`            | Permanent playable puzzle with decimal ID 47                             |
| `/archive/`       | Dated puzzles through today, newest first                                |
| `/agents/`        | Data contract, package and CLI examples                                  |
| `/about/`         | Design process, limitations, credits and link to the lab                 |
| `/lab/`           | Existing free reading, real recordings and RISC-V workbench              |
| `/lab/about/`     | Existing technical notes for that experiment                             |
| `/api/index.json` | Versioned manifest of dates, IDs, relative JSON paths and content hashes |
| `/api/47.json`    | Complete versioned puzzle, suitable for offline execution                |

Build scheduled pages ahead of time. Select the same date in browser and CLI
using the device clock. Refresh the manifest on a new visit. If the schedule
runs out, label the latest puzzle with its date and explain the gap. Before the
first release, offer the demo. Show a retry on fetch failure. Never substitute
another machine at a numbered URL.

Future puzzles in static files and git are visible to anyone who looks. Accept
that for launch. Avoid claims about unseen benchmark data. Keep published
puzzles immutable and test against archived examples. Withdraw a broken puzzle
with an explanation and link to a replacement under a new ID.

## Solver API and CLI

The static JSON is the public API. Someone writing a solver in Rust should be
able to use the format without installing Node. Publish a schema, precise
semantics and executable examples with expected results. Provide the human
manual as plain text in the same response. Treat all puzzle content as data when
passing it to agents.

A v1 record contains `version`, `id`, `date` (UTC YYYY-MM-DD), `name`,
`designer`, `source`, `provenanceUrl`, `manual`, `spec`, `challenge` and
`limits`. Include the ISA version in `spec`. Encode target and output as arrays
of integers from 0 to 255. For example, the demo challenge is
`{"output":[72,69,76,76,79],"halt":true}`. Reject unsupported versions with an
actionable error.

Plan a small ESM package with a Node CLI. Keep the interpreter, parser, manual
generator, score and result formatter free of Astro, DOM, Node and WebLLM
dependencies. Separate fetching from execution. Use the same library in the site
and CLI. The package name below is provisional. Check availability before
release. Use a local package and packed tarball for testing.

```js
import { loadPuzzle, execute } from "llmcpu";

const puzzle = await loadPuzzle(47);
const result = execute(puzzle, "10 48 40 33 40 27 41 23 40 ff");
console.log(result.passed, result.output, result.steps);
```

This example assumes the demo at ID 47. Replace it with a non-scoring demo URL
or local fixture in public docs. Never publish a daily answer as sample code.
Support hex or Uint8Array input. Return `passed`, `output`, `bytes`, `steps`,
`pc`, `registers`, `reason`, `row` and optional `trace`. Distinguish halt,
fault, step limit and output limit. A wrong answer can halt cleanly.

```sh
npx llmcpu today
npx llmcpu show 47 --json
npx llmcpu run "10 48 40 ff" --id 47 --json --trace
npx llmcpu share "10 48 40 ff" --id 47
```

Default to today. Encourage agents to pin the returned ID for subsequent runs.
Support a local puzzle file for offline use. Print a single JSON value on stdout
in JSON mode. Diagnostics go to stderr. Exit 0 for success, 1 for a completed
unsuccessful run and 2 for usage, input, version or I/O errors. For Share, rerun
locally and print a spoiler-free single result with cost on success and a
permalink. Omit attempt counts the CLI can't know. Never post anywhere. Agent
comparisons are self-reported.

The site holds no provider credentials. People can use their own coding agent or
local solver. For an acceptance test, give an agent only the For agents page and
ask it to solve an archived puzzle using the CLI for feedback.

## Can its inventor run it?

Offer this after a reference solve. Freeze a copy of the successful bytes. Show
the model identifier, download estimate and WebGPU requirement before loading
anything. Keep scoring, sharing and the archive available if the browser lacks
an adapter, the model won't fit or the visitor cancels.

Use the credited model where available. Show the exact runtime build and
quantisation. If the original build is unavailable, label the substitution and
offer it explicitly as a different processor. Never imply a fresh model instance
remembers designing the ISA.

For each instruction, give the model the same manual the player read, the
program bytes and its own current machine state. Withhold the target, witness,
player score, reference trace and expected next state. Ask for one bounded,
structured transition containing next PC, register values, appended bytes and
halt or fault status. Validate shape and resource limits. Keep legal but
semantically wrong predictions so a visitor can inspect them.

Run the reference from the same initial state. Compare PC, registers, output and
termination at each step. Pause at the first mismatch with the fetched bytes,
relevant manual entry and both state changes side by side. Let the visitor
continue the two executions independently. Distinguish invalid model output,
cancellation, inference budget exhaustion and machine faults. Show elapsed time
and allow Stop between calls. Start with a 32-call model budget and explain
truncated comparisons. Never score a truncated run as a win.

Reuse the [backend interface](site/src/lib/llm/backend.ts) and dynamically
import [WebLLM](site/src/lib/llm/webllm.ts) on demand. Keep this prompt and
transition schema separate from the lab's micro-ops. Mock completions in CI. Run
a real-model smoke test after the suite passes and before release. A recorded
example, if added, must identify the actual program and model and say it's a
replay. It can't stand in for execution of a visitor's submission.

## Build order and checks

1. **Playable demo.** Put the portable engine in a local package, with the site
   consuming it by local dependency. Build Carbon copy, the editor, Step, Run,
   Reset, scoring and Copy result. Keep the demo on a development route until a
   real daily puzzle exists. Test the worked programs, nibble and byte
   boundaries, malformed hex, truncation, loops, output limits, duplicate
   letters, six misses, late solves and improvements.
2. **Real machines.** Generate three candidates with distinct programming
   tricks, validate provenance and playtest from the manual. Revise the
   vocabulary before committing to v1. Confirm at least one inventor can run in
   the browser. Keep the demo as a permanent conformance fixture.
3. **Daily publication.** Build the manifest, permalinks, archive and JSON. Move
   the existing machine and its technical notes to the lab. Check relative URLs,
   old recordings, custom inputs, the oracle and comparison mode. Update README
   and the project brief in AGENTS.md when the home page changes. Keep the lab
   constraints there.
4. **Agent access.** Add the CLI and For agents page. Compare browser, imported
   package and packed CLI results on every witness and a shared set of failing
   programs. Test UTC rollover, stale schedules, missing files and unsupported
   versions. Package publication is a separate release.
5. **Inventor execution.** Add the optional comparison. Test agreement, first
   divergence, malformed replies, missing GPU and cancellation. Inspect the
   production bundle and network requests to verify that ordinary play needs
   neither WebLLM nor a model download. Check a live comparison on weddle and
   record the model build and result.
6. **Launch collection.** Curate the initial schedule. Check mobile and desktop
   layouts, keyboard play, failed persistence, copy fallback and links opened in
   a clean browser. Verify that every numbered puzzle has a passing witness and
   an accurate manual. Confirm that the build catches duplicate IDs, duplicate
   dates and schedule gaps.

Read [AGENTS.md](AGENTS.md) and the [README](README.md) before changing code.
Run the existing site checks with mise from `site/`. Include the portable
package in CI as soon as it exists.

```sh
mise exec -- pnpm run format:check
mise exec -- pnpm run lint
mise exec -- pnpm run lint:css
mise exec -- pnpm run typecheck
mise exec -- pnpm run test
mise exec -- pnpm run build
```

For launch, leave out accounts, leaderboards, streaks, generated postcards,
user-published machines, server-side judging and changes to the lab's
experimental controls. The first build is complete when someone can solve Carbon
copy on a phone without WebGPU, share the grid and reproduce the same execution
from the portable library.
