---
name: design-cpu
description: Design and playtest new llmcpu daily programming puzzles. Use for the puzzle collection, not the lab’s free readings.
---

Work from `site/` with `mise exec --`. Keep published puzzles immutable.

1. Design the machine and target together. Pick a trick missing from nearby
   dates. Aim for an approachable first solution and a shorter one that
   rewards an insight. Avoid literal transcription, repetitive tapping and
   arithmetic busywork. See `cpu/index.ts` for the ISA.
2. Add the next UTC date and ID in `puzzles/schedule.json`. Put the CPU,
   actual model ID and reasoning effort, a tiny non-solving example and an
   optional-to-read hint in `proposals.json`. The hint should point at a
   relationship the player can discover. Keep the solution and explanation
   in `witnesses.json` only, in schedule order.
3. Try `mise exec -- pnpm exec tsx tools/solve.ts ID`. The search skips jumps,
   restricts immediates and prunes states. If a shortcut makes the intended
   trick pointless, revise the machine. Check that the trick still works
   using Step and the rendered manual on a phone.
4. Run the README checks. Qwen is the optional browser processor. Record the
   actual designer independently of that comparison.
