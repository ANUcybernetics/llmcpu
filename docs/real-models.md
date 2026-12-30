# Real models and recordings

## Trying a real model from the command line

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
