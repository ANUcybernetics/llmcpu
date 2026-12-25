import { z } from "zod";
import { reset, parse, step, dump, hex, describe, decode, type Puzzle, type State } from "llmcpu";
import { webLlmModelId, type Backend } from "../lib/llm/backend";
const byte = z.int().min(0).max(255);
export async function prediction(backend: Backend, p: Puzzle, program: Uint8Array, state: State) {
  const registers = z.strictObject(
    Object.fromEntries(Object.keys(state.registers).map((k) => [k, byte])),
  );
  const schema = z.strictObject({
    pc: z.int().min(0).max(256),
    registers,
    appended: z.array(byte).max(Math.min(16, 64 - state.output.length)),
    status: z.enum(["continue", "halt", "fault"]),
  });
  const { text } = await backend.complete(
    [
      {
        role: "system",
        content:
          "Execute one instruction of this byte computer. Report all registers and the next PC as decimal integers. Return only newly printed bytes in appended.\n" +
          p.manual,
      },
      {
        role: "user",
        content: "Program (hex) " + dump(program) + "\nState (decimal) " + JSON.stringify(state),
      },
    ],
    { temperature: 0, maxTokens: 220, jsonSchema: z.toJSONSchema(schema) },
  );
  const result = schema.parse(JSON.parse(text));
  return result;
}
const node = (id: string) => document.getElementById(id)!;
export function setupComparison(p: Puzzle, best: () => string) {
  if (!p.id) {
    node("inventor").hidden = true;
    return;
  }
  const start = document.querySelector<HTMLButtonElement>("#compare")!,
    stop = node("stop"),
    progress = node("progress"),
    log = node("comparison");
  node("estimate").textContent =
    "Qwen3 0.6B · q4f32_1 · WebLLM 0.2.89 · about 0.5 GB download. Requires WebGPU. A fresh instance gets the manual and your best program. Stops at the first disagreement or after 32 calls.";
  let cancelled = false;
  stop.addEventListener("click", () => {
    cancelled = true;
    progress.textContent = "Stopping after the current call…";
  });
  start.addEventListener("click", async () => {
    const program = parse(best());
    const snapshot = document.createElement("pre");
    snapshot.textContent = "Program · " + dump(program);
    let backend: (Backend & { unload: () => Promise<void> }) | undefined;
    const began = performance.now();
    const report = (message: string) => {
      progress.textContent =
        message + " · " + Math.round((performance.now() - began) / 1000) + " s";
    };
    start.disabled = true;
    stop.hidden = false;
    cancelled = false;
    log.replaceChildren(snapshot);
    try {
      if (!(await navigator.gpu?.requestAdapter())) {
        report("No WebGPU adapter available.");
        return;
      }
      const { createWebLlmBackend } = await import("../lib/llm/webllm");
      backend = await createWebLlmBackend(webLlmModelId("Qwen3-0.6B", false), (r) => {
        if (!cancelled) report(r.text);
      });
      let state = reset(p.spec);
      for (let i = 1; i <= 32; i++) {
        if (cancelled) return;
        report("Asking for instruction " + i);
        const predicted = await prediction(backend, p, program, state);
        if (cancelled) return;
        const d = decode(p.spec, program, state.pc);
        const next = step(p.spec, program, state);
        const expected = {
          pc: next.pc,
          registers: next.registers,
          appended: next.output.slice(state.output.length),
          status: next.reason ?? "continue",
        };
        const show = (x: typeof predicted | typeof expected) =>
          "PC " +
          hex(x.pc) +
          " " +
          Object.entries(x.registers)
            .map(([k, v]) => k + " " + hex(v))
            .join(" ") +
          " · out [" +
          dump(x.appended) +
          "] · " +
          x.status;
        const line = document.createElement("pre");
        line.textContent =
          i +
          ". " +
          dump(d.fetched) +
          " · " +
          describe(d.code) +
          "\nQwen       " +
          show(predicted) +
          "\nReference  " +
          show(expected);
        log.append(line);
        log.scrollTop = log.scrollHeight;
        if (
          predicted.pc !== expected.pc ||
          predicted.status !== expected.status ||
          dump(predicted.appended) !== dump(expected.appended) ||
          Object.entries(expected.registers).some(([k, v]) => predicted.registers[k] !== v)
        ) {
          report("First disagreement at instruction " + i);
          return;
        }
        if (next.reason) {
          report("Agreed through halt.");
          return;
        }
        state = next;
      }
      report("32 calls reached. Comparison incomplete.");
    } catch (e) {
      report(
        e instanceof z.ZodError || e instanceof SyntaxError
          ? "Invalid model response."
          : "Model unavailable. " + String(e),
      );
    } finally {
      if (cancelled) report("Cancelled.");
      stop.hidden = true;
      start.disabled = false;
      await backend?.unload();
    }
  });
}
