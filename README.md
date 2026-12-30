# llmcpu

[Play today’s puzzle](https://anucybernetics.github.io/llmcpu/)

Each day you program a different computer designed by a language model. Print
the target and halt. Shorter programs win, with executed instructions as the
tiebreaker. After solving you can ask Qwen3 0.6B to execute your program and see
where it disagrees with the interpreter.

## Setup

The toolchain comes from `mise.toml` (node, pnpm, uv). Building the programs
also needs Ubuntu 24.04's `clang-18`, `lld-18` and `llvm-18` packages. CI uses
them to rebuild the programs and check the committed artefacts.

```sh
cd site
mise exec -- pnpm install
```

## Usage

```sh
cd site
mise exec -- pnpm run dev          # http://localhost:4321/llmcpu/
```

See [For agents](https://anucybernetics.github.io/llmcpu/agents/) for the API,
downloadable package and CLI.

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

The "RISC-V oracle" entry in the model dropdown is the silicon CPU answering in
the model's place. It needs no download or GPU and is the quickest way to see
the machinery work, including in tests and on machines without WebGPU.

[Each step of a run](docs/lab.md) goes through a language the model designs, a
prompt and a list of ops. You can also
[run a real model from the command line and record the run](docs/real-models.md).

## Development

The browser and CLI share the interpreter in `site/cpu/`. The build packs the
local workspace package, generates the archive and API from `site/puzzles/`,
then checks the packed CLI against every puzzle. Use the
[CPU design skill](.agents/skills/design-cpu/SKILL.md) to add dates. Future
puzzles and test solutions are public in this repo.

```sh
cd site
mise exec -- pnpm run typecheck
mise exec -- pnpm run lint && mise exec -- pnpm run lint:css
mise exec -- pnpm run format:check
mise exec -- pnpm run test         # puzzle and lab suites
mise exec -- pnpm run build

cd ../programs
make                               # rebuild every program's .elf, disasm.txt and lines.json
```

Deploys to GitHub Pages from `main` via `.github/workflows/pages.yml`.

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

## Documentation

- [how the lab runs a program](docs/lab.md)
- [real models and recordings](docs/real-models.md)
- [puzzle design](DESIGN.md)

## Licence

The code is [MIT](LICENSE) licensed.
[The inputs' README](site/src/data/inputs/README.md) says where the poem and the
font come from.
