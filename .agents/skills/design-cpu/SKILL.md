---
name: design-cpu
description: Generate, curate and test new daily llmcpu computers and programming puzzles. Use for the puzzle collection, not the lab's free readings.
---

Work from `site/` with `mise exec --`. See `cpu/index.ts` for the ISA and
`puzzles/collection.ts` for the host instructions. Keep published IDs immutable.

1. Pick a programming trick missing from nearby dates. Give the model a short
   seed and a few compatible options. Use the README GPU recipe with
   Qwen3-0.6B on the built lab. Check `window.llmcpu.backend.id`. For this
   collection use Qwen3-0.6B-q4f32_1-MLC. If changing models, update the
   credits and comparison runtime too.
2. Evaluate `tools/design.js` in that tab, then call e.g.
   `await window.designBatch([["Ripple","Vary the stride.","65,66","1,2","out=A A=A+B|out=A A=A-B","A=A+n|A=A^n","B=n|B=B+n"]])`.
   The last three fields specify choices for 50, 2n and 3n. Capture
   `window.designs` before reloading. Keep the prompt, options, model and raw
   response intact. Record the generator and WebLLM versions, previous attempts
   and any fixed choices. Reject malformed output.
3. Append matching entries in order to `puzzles/proposals.json`,
   `schedule.json` and `witnesses.json`. Choose a short target with an obvious
   solution and a shorter one that uses the trick. Keep both the trick and the
   solution in witnesses only. Check the next UTC date and unused ID.
4. Try `mise exec -- pnpm exec tsx tools/solve.ts ID`. The bounded search skips
   branches and restricts immediates. It can miss a solution. Solve from the
   rendered manual too. Check the manual on a phone and verify the inventor
   comparison with the credited build after the README checks pass.
