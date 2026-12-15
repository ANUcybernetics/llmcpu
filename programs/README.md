# programs/

Each subdirectory contains a tiny bare-metal RV32I program for llmcpu,
with `main.c` and `program.json` (title, blurb, exact expected
console output, display order, and optionally the number of pixels it lights
and an instruction budget above the default 500). The site reads the committed
source and build artefacts without invoking a cross-compiler.

## Machine spec

|               |                                                                                       |
| ------------- | ------------------------------------------------------------------------------------- |
| ISA           | RV32I only --- no M, no A, no F, no C (compressed)                                    |
| RAM           | 16 KiB, `0x00000000`--`0x00003FFF` (code, rodata, data, bss all here)                 |
| Entry point   | `_start` at `0x00000000`                                                              |
| Stack         | initial `sp = 0x00004000`, grows down                                                 |
| MMIO: CONSOLE | `0x00004000`-`0x40ff` page; a store prints its bytes, lowest first, to the first zero |
| MMIO: HALT    | `0x00004100`, word store, stored value is the exit code                               |

No interrupts, no `ecall`/`ebreak`.

## Building

```
make        # builds every */main.c into <dir>/main.elf, disasm.txt, lines.json
make clean  # removes intermediate *.o only; elf/disasm/lines.json are committed
```

Use Ubuntu 24.04's `clang-18`, `lld-18` and `llvm-18` packages, plus `uv`
for `lines.py`. See `Makefile` for the exact flags. These packages reproduce
every byte of the build. A different clang changes the output. The
`.github/workflows/programs.yml` workflow rebuilds on every change under
`programs/` and fails if the committed artefacts differ.

## No `*`, `/`, `%`

This target has no M extension and links with `-nostdlib`, so there is no
`__mulsi3`/`__udivsi3`/etc. from compiler-rt. Using `*`, `/` or `%` on an `int`
emits a call to one of those and the link fails with an undefined symbol (`make`
checks this explicitly via `llvm-nm-18 -u`). `llmcpu.h`'s `put_uint` prints
decimal via repeated subtraction of powers of ten for this reason.

## Source and build outputs

Each program has a checked-in `main.c` and `program.json`. The shared source
files are `link.ld`, `start.S`, `llmcpu.h`, `Makefile` and `lines.py`.

`make` generates `main.elf`, `disasm.txt` and `lines.json` for each program.
Commit these so the site build can use them. Keep intermediate `*.o` files out
of git. `make clean` removes them.
