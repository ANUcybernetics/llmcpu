# llmcpu

[Play today’s puzzle](https://anucybernetics.github.io/llmcpu/)

Each day you program a different computer designed by a language model. Print
the target and halt. Shorter programs win, with executed instructions as the
tiebreaker. After solving you can ask Qwen3 0.6B to execute your program and see
where it disagrees with the interpreter.

The browser and CLI share the interpreter in `site/cpu/`. See
[For agents](https://anucybernetics.github.io/llmcpu/agents/) for the API,
downloadable package and CLI. The build packs the local workspace package,
generates the archive and API from `site/puzzles/`, then checks the packed CLI
against every puzzle. Use the
[CPU design skill](.agents/skills/design-cpu/SKILL.md) to add dates. Future
puzzles and test solutions are public in this repo.

## The lab

A computer whose CPU is a language model. The model gets the bytes at the
program counter and a few tools (read and write memory, read and write
registers, perform one 32-bit arithmetic operation, print, light a pixel, move
the program counter). It runs whatever is in memory, whether that's a poem, a
photograph, a MIDI file, a font, an x86-64 executable, noise or a real RISC-V
program. By default, the model defines its own instruction set for the bytes
before execution. Each step asks the model to follow that definition. The page
shows where the model rewrites the program, where it breaks its own rules and
what it draws on a 32 by 32 display. Recordings of real runs replay on any
machine. For RISC-V programs, the RV32I interpreter can run in lockstep with the
model so you can see where their results differ.

The machine runs in TypeScript and the model runs through
[WebLLM](https://github.com/mlc-ai/web-llm) on WebGPU, both in the browser.
There is no server. Live at
[the lab](https://anucybernetics.github.io/llmcpu/lab/).

### Repository layout

- **`programs/`**: small bare-metal C programs compiled with clang for the
  machine (RV32I, 16 KiB, a memory-mapped console page, halt port and pixel
  display). The ELFs, objdump listings and DWARF line tables are committed, so
  the site build needs no cross-compiler. `programs/README.md` has the machine
  spec and build notes.
- **`site/`**: the Astro static site. `site/src/lib/rv32i` is the machine
  (decoder, executor, ELF loader, any-bytes images), `site/src/lib/llm` is the
  model side (micro-op schema, prompt builder, runner, lockstep comparator,
  reading measures, WebLLM and mock backends), `site/src/lib/inputs.ts` is the
  gallery (texts and images under `site/src/data/inputs`, plus the programs),
  `site/src/app` is the page.

## Working on it

The toolchain comes from `mise.toml` (node, pnpm, uv). Building the programs
also needs Ubuntu 24.04's `clang-18`, `lld-18` and `llvm-18` packages. CI uses
them to rebuild the programs and check the committed artefacts.

```sh
cd site
mise exec -- pnpm install
mise exec -- pnpm run dev          # http://localhost:4321/llmcpu/
mise exec -- pnpm run typecheck
mise exec -- pnpm run lint && mise exec -- pnpm run lint:css
mise exec -- pnpm run format:check
mise exec -- pnpm run test         # puzzle and lab suites
mise exec -- pnpm run build

cd ../programs
make                               # rebuild every program's .elf, disasm.txt and lines.json
```

The "RISC-V oracle" entry in the model dropdown is the silicon CPU answering in
the model's place. It needs no download or GPU and is the quickest way to see
the machinery work, including in tests and on machines without WebGPU.

### Trying a real model from the command line

Headless Chrome gets no WebGPU adapter by default. On a Linux box with an NVIDIA
card and the Vulkan ICD installed, `agent-browser` can reach it:

```sh
cd site && mise exec -- pnpm run build && mise exec -- pnpm exec astro preview --port 4321 &
export AGENT_BROWSER_SESSION=gpu
agent-browser --args "--no-sandbox,--enable-unsafe-webgpu,--ignore-gpu-blocklist,--enable-features=Vulkan,--use-vulkan=native,--use-angle=vulkan" \
  open http://localhost:4321/llmcpu/lab/
agent-browser select "#model" "Qwen3.5-2B" && agent-browser click "#load-model"   # ~1 min first time, cached after
agent-browser click "#step"                     # then read #status, #latest, #trace
```

The adapter reports no `shader-f16`, so the page picks the q4f32 model builds
there. Once a model is loaded,
`window.llmcpu.backend.complete(messages, { jsonSchema, maxTokens, temperature })`
in the page console calls it directly, which is the fastest way to try a schema
or prompt change.

## How the lab runs a program

1. In step zero of a free reading, the model gets the first 64 bytes of memory
   and designs a language for them. Its JSON reply names the language, defines
   instructions and how their bytes determine their effects, explains registers
   and memory, and works through the first instruction. The design appears on
   the page and in the prompt on every step. A `revise` op changes one part of
   the design and the trace shows the change.
2. The prompt contains the selected machine state, 64 bytes from the PC in the
   free reading, the model's own recent trace, its language and its scratchpad
   note. By default the prompt gives no instruction definitions. The reading
   control also allows RISC-V with raw words, a manual or each instruction
   decoded for the model.
3. The model replies with a one-sentence comment and a list of ops in JSON that
   follows the schema.
4. Ops are applied in order. Ops that return information (`peek`, `load`,
   `get_reg`, `alu`, `disasm`) pause the list and the model is asked again with
   the results. `set_pc` commits the instruction.
5. In the free reading, the runner requires the model to change the PC and do
   something else during each instruction. The trace reports what was read,
   printed, drawn and written, flags an instruction whose bytes were read before
   with a different effect, and counts the bytes of the program the model has
   rewritten. With a RISC-V program and the silicon comparison on, the reference
   interpreter executes one instruction per model step. The comparison covers
   every register, byte and pixel.

## Recordings

`site/src/data/recordings/*.json` are complete traces of real runs (image,
knobs, design step, every step with its rounds and delta, who ran it where and
when). The same page replays them without loading a model. Keep the captured
traces intact. To make a recording, build and preview the site, open the
GPU-enabled browser session as above and run the recording script.

```sh
scripts/record-run.sh Qwen3.5-9B dickinson 40 site/src/data/recordings/poem-9b.json \
  poem-9b "The poem, read by Qwen3.5 9B" "NVIDIA RTX 6000 Ada (48 GB), weddle" "what happened, in a sentence"
```

The script runs up to that many instructions (or to a halt), then saves what the
page's `window.llmcpu.record()` returns. Add `notes` afterwards by editing
`meta.notes` only.

Deploys to GitHub Pages from `main` via `.github/workflows/pages.yml`.

## Licence

The code is [MIT](LICENSE) licensed.
[The inputs' README](site/src/data/inputs/README.md) says where the poem and the
font come from.
