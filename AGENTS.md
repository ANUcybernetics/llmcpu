# llmcpu

The home page is a daily code golf puzzle. Keep the browser and CLI on the same
portable interpreter. Preserve published puzzles and their semantics. Use the
design-cpu skill for new machines. Keep witnesses out of client code, public
JSON and examples. Only the optional LLM comparison needs WebGPU.

## Lab

The lab runs a computer whose CPU is a language model in the browser. Treat any
bytes as a program. In step zero, the model designs a language for those bytes
before running them. Use the copy, defaults and layout to show how the model
keeps running when it departs from its rules. The trace reports what the model
reads, prints, draws and writes, where it rewrites the program and where it
breaks its rules. RISC-V is one possible input and the silicon comparison is
optional.

See `README.md` for layout and checks, and `docs/real-models.md` for real-model
runs and recordings. Run commands with `mise exec --`.

## Lab constraints

- The machine spec (16 KiB RAM, sp at 0x4000, console page 0x4000 to 0x40ff,
  halt at 0x4100, display 0x5000 to 0x53ff as 32 by 32 bytes, entry at 0) is
  shared by `programs/link.ld`, `programs/llmcpu.h`, `programs/start.S`,
  `site/src/lib/rv32i/machine.ts`, the system prompt in `prompt.ts` and the lab
  about page. Change all or none.
- Build for RV32I without libc. See `programs/README.md` for the link
  constraints on `*`, `/` and `%`. Keep dynamic traces to a few hundred
  instructions (a browser model takes 5 to 30 s per instruction). Keep inputs
  `volatile` where clang would fold them at compile time.
- Run `make` in `programs/` after changing a source. Regenerate `main.elf`,
  `disasm.txt` and `lines.json` with the pinned Ubuntu 24.04 llvm-18 packages.
  Never edit them by hand. The tests check the decoder against `disasm.txt`. CI
  fails if a regenerated file differs from the committed artefact.
- Preserve the per-op shapes, required fields and hex strings in the grammar in
  `site/src/lib/llm/ops.ts`. Keep `OpSchema` (Zod) accepting everything the
  grammar can produce.
- Keep `stripThinking` in `webllm.ts`. WebLLM prepends an empty `<think>` block
  even with thinking off, which breaks JSON parsing.
- The mock backend is the only model in tests and CI. Prompt or op changes need
  a green suite before a real model is tried, and a real-model check before they
  ship (see `docs/real-models.md`).
- Use `scripts/record-run.sh` to capture real runs under
  `site/src/data/recordings`. Never edit or synthesise runs. Label replays on
  the page. Bundle only their `meta`. Keep `RecordingMeta` and the replay
  compatible with shipped files, or re-record them.
- `LlmStep`, `Delta` and `DesignStep` are the recording format. A change to
  their shape is a change to every shipped recording.
- WebLLM is a 6 MB chunk loaded by dynamic import only when a real model is
  chosen. Keep it out of the initial bundle.
