import { offerTutorial, dismissTutorial } from "./welcome";
import { enableSwipes } from "./swipe";
import { storageKey } from "./puzzle-key";
import {
  loadPuzzle,
  execute,
  parse,
  InputError,
  hex,
  dump,
  printable,
  describe,
  decode,
  reset,
  step,
  rules,
  semantics,
  score,
  share,
  type Puzzle,
} from "llmcpu";
import { setupComparison } from "./inventor";
const endsDigit = /\S$/;
const startsDigit = /^\S/;
const placeholder = /n|xx/;

const base = new URL(import.meta.env.BASE_URL.replace(/\/?$/, "/"), location.origin).href;
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const text = (id: string, v: string) => {
  el(id).textContent = v;
};
const program = el<HTMLTextAreaElement>("program");
const id = el("play").dataset.id;
const today = () => new Date().toISOString().slice(0, 10);
const opened = today();
const notice = (message: string) => {
  const a = document.createElement("a");
  a.href = base;
  a.textContent = "Today’s puzzle";
  el("notice").replaceChildren(message, " ", a);
  el("notice").hidden = false;
};
const literalPrint = /print (\d+)(?=,|$)/;
// Keep the compact ISA notation in the portable manual. Show ASCII beside
// literal prints in the browser so players can read them alongside the target.
function instruction(code: string) {
  return describe(code)
    .replace("if B ≠ 0", "if old B ≠ 0")
    .replace(literalPrint, (label, n) => {
      const value = Number(n);
      return value === 32
        ? label + " (space)"
        : value > 32 && value < 127
          ? label + " (“" + String.fromCharCode(value) + "”)"
          : label;
    });
}
function play(p: Puzzle) {
  const {
    spec: s,
    challenge: { output: target },
  } = p;
  const key = storageKey(p);
  let best = "",
    history: number[] = [];
  let state = reset(s);
  const past: (typeof state)[] = [];
  const back = el<HTMLButtonElement>("back");
  let bytes: Uint8Array | undefined;
  const save = () => {
    try {
      localStorage.setItem(key, JSON.stringify({ draft: program.value, best, history }));
    } catch {
      el("storage").hidden = false;
    }
  };
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? "{}");
    if (typeof stored.draft === "string") program.value = stored.draft;
    if (stored.best && typeof stored.best === "string" && execute(p, stored.best).passed) {
      best = stored.best;
      history = Array.isArray(stored.history) ? stored.history.filter(Number.isInteger) : [];
    }
  } catch {
    el("storage").hidden = false;
  }
  const showBest = () => {
    if (!best) return;
    const r = execute(p, best);
    text(
      "best",
      "Best · " +
        r.bytes +
        " bytes · " +
        r.steps +
        " instructions" +
        (history.length > 1 ? " (" + history.join(" → ") + ")" : ""),
    );
    text(
      "par",
      "Our solution uses " +
        p.par +
        " bytes. " +
        (r.bytes < p.par
          ? "You beat it!"
          : r.bytes === p.par
            ? "You matched it."
            : "Can you get there?"),
    );
    el("success").hidden = false;
    el("fallback").hidden = true;
    text("copy", "Copy result");
  };
  showBest();
  offerTutorial(!!best);
  text(
    "edition",
    p.id ? "Puzzle #" + String(p.id).padStart(3, "0") + " · " + p.date + " UTC" : "Practice · Demo",
  );
  text("title", p.name);
  document.title = p.name + " · llmcpu";
  const guide = JSON.parse(el("play").dataset.guides!)[p.id];
  if (guide?.hint) {
    el("hint").hidden = false;
    text("clue", guide.hint);
  }
  text(
    "credit",
    p.id ? "CPU design · " + (guide?.credit ?? p.designer) : "Hand-written practice computer",
  );
  text(
    "origin",
    p.id > 1
      ? "Astra designed this computer and its target together. We checked a solution with the same interpreter you use here. Qwen can try your program after you solve it."
      : p.id
        ? "We gave Qwen the word “" +
          p.source +
          "”, a design prompt and a choice of operations. It filled in three instructions and the starting values. Some choices were fixed. We supplied load, print and halt, then chose a target and checked a solution."
        : "This machine tests the rules used by the daily puzzles.",
  );
  el<HTMLAnchorElement>("proposal").href = new URL(p.provenanceUrl, base).href;
  text("target", printable(target));
  text("start", rules(s));
  const ops = Object.keys(s.ops);
  text(
    "notation",
    [
      ops.some((k) => k.includes("n")) ? "n = one hex digit (0–f)" : "",
      ops.some((k) => k.includes("xx")) ? "xx = one byte (00–ff)" : "",
      target.includes(32) ? "␣ = space" : "",
      "Numbers in formulas are decimal.",
    ]
      .filter(Boolean)
      .join(" · "),
  );
  text("rules", semantics);
  const example = guide?.example ?? "10 21 40 ff";
  text("example", example + " prints “" + printable(execute(p, example).output) + "” and halts.");
  if (id === undefined && p.date !== opened && p.id)
    notice("No puzzle scheduled today. Showing " + p.date + ".");
  setInterval(() => {
    if (today() !== opened) notice("A new UTC day has started.");
  }, 30000);
  const tiles = target.map((v) => {
    const tile = document.createElement("span"),
      label = document.createElement("small");
    label.textContent = hex(v);
    tile.append(v === 32 ? "␣" : printable([v]), label);
    el("tiles").append(tile);
    return tile;
  });
  function render(message: string, showScore = false) {
    back.disabled = past.length === 0;
    const row = score(target, state);
    tiles.forEach((tile, i) => {
      tile.className = showScore ? row[i] : "";
      tile.title = showScore ? row[i] : "";
      tile.setAttribute(
        "aria-label",
        (target[i] === 32 ? "space" : printable([target[i]])) +
          " hex " +
          hex(target[i]) +
          " " +
          tile.title,
      );
    });
    text("steps", state.steps + " step" + (state.steps === 1 ? "" : "s"));
    text(
      "registers",
      [
        "PC " + hex(state.pc),
        ...Object.entries(state.registers).map(([r, v]) => r + " " + hex(v)),
      ].join("   "),
    );
    text("output", printable(state.output));
    text("hex", dump(state.output));
    text("status", message);
    const listing = el("assembly");
    listing.replaceChildren();
    if (!bytes) {
      listing.textContent = "Byte offsets and instructions appear here.";
      return;
    }
    let active: HTMLElement | undefined;
    for (let pc = 0; pc < bytes.length;) {
      const d = decode(s, bytes, pc);
      const line = document.createElement("span");
      line.textContent =
        hex(pc) +
        "   " +
        dump(d.fetched).padEnd(6) +
        " " +
        (d.fault ??
          instruction(d.code)
            .replace(/\bn\b/g, String(d.n))
            .replace(/\bxx\b/g, String(d.xx)));
      if (pc === state.pc) {
        line.className = "active";
        active = line;
      }
      listing.append(line);
      pc += d.width;
    }
    if (active) listing.scrollTop = active.offsetTop - listing.offsetTop - 40;
    if (!active && state.pc < bytes.length) {
      const d = decode(s, bytes, state.pc);
      const actual = document.createElement("span");
      actual.className = "active";
      actual.textContent =
        "PC " +
        hex(state.pc) +
        " (inside operand) · " +
        dump(d.fetched) +
        " " +
        (d.fault ?? instruction(d.code));
      listing.prepend(actual);
      listing.scrollTop = 0;
    }
  }
  function edit() {
    state = reset(s);
    past.length = 0;
    bytes = undefined;
    text("error", "");
    try {
      bytes = parse(program.value);
    } catch (e) {
      if (e instanceof InputError && program.value.trim())
        text("error", e.message + " at character " + (e.offset + 1));
    }
    text("count", (bytes?.length ?? 0) + " / 256 bytes");
    render(bytes ? "Ready to run." : "Type hex or tap an instruction to begin.");
  }
  function run(single: boolean) {
    if (!bytes) {
      try {
        parse(program.value);
      } catch (e) {
        if (e instanceof InputError) {
          program.focus();
          program.setSelectionRange(e.offset, e.offset + 1);
          text("error", e.message);
        }
      }
      return;
    }
    if (!single || state.reason) {
      past.length = 0;
      state = reset(s);
    }
    const advance = () => {
      past.push(state);
      state = step(s, bytes!, state);
    };
    advance();
    if (!single) while (!state.reason) advance();
    report();
  }
  function report() {
    if (!bytes) return;
    if (el("status").getBoundingClientRect().top < el("run").getBoundingClientRect().bottom)
      el("console").scrollIntoView({ block: "start" });
    const at = " at PC " + hex(state.pc);
    const mismatch = target.findIndex((v, i) => state.output[i] !== v);
    const ok = score(target, state).every((x) => x === "exact");
    if (ok) {
      dismissTutorial();
      el("welcome").hidden = true;
      const previous = best ? execute(p, best) : undefined;
      if (
        !previous ||
        bytes.length < previous.bytes ||
        (bytes.length === previous.bytes && state.steps < previous.steps)
      ) {
        if (previous?.bytes !== bytes.length) history.push(bytes.length);
        best = dump(bytes);
        save();
        showBest();
      }
      render("Solved! " + bytes.length + " bytes · " + state.steps + " instructions.", true);
    } else if (state.reason === "halt") {
      render(
        "Halted" +
          at +
          ". " +
          (mismatch === -1
            ? "Extra output."
            : "Expected " + hex(target[mismatch]) + " at output byte " + (mismatch + 1) + "."),
        true,
      );
    } else if (state.reason) render(state.reason + at + ".", true);
    else
      render("Next" + at + " · " + (decode(s, bytes, state.pc).key ?? "invalid instruction"), true);
  }
  program.addEventListener("input", () => {
    edit();
    save();
  });
  program.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      run(false);
    }
  });
  function rewind() {
    const previous = past.pop();
    if (!previous) return;
    state = previous;
    report();
  }
  back.addEventListener("click", rewind);
  enableSwipes(el("console"), (action) => {
    if (action === "back") rewind();
    else if (bytes && !state.reason) run(true);
  });
  el("run").addEventListener("click", () => run(false));
  el("step").addEventListener("click", () => run(true));
  el("reset").addEventListener("click", edit);
  el("restore").addEventListener("click", () => {
    program.value = best;
    edit();
    save();
  });
  el("copy").addEventListener("click", async () => {
    const result = share(p, execute(p, best), base, history);
    try {
      await navigator.clipboard.writeText(result);
      text("copy", "Copied");
    } catch {
      const fallback = el<HTMLTextAreaElement>("fallback");
      fallback.hidden = false;
      fallback.value = result;
      fallback.select();
    }
  });
  const dialog = el<HTMLDialogElement>("operand"),
    value = el<HTMLInputElement>("value");
  for (const [op, code] of Object.entries(s.ops).toSorted(([a], [b]) => a.localeCompare(b))) {
    const button = document.createElement("button"),
      label = document.createElement("b");
    label.textContent = op;
    button.append(label, instruction(code));
    button.addEventListener("click", () => {
      const start = program.selectionStart,
        end = program.selectionEnd;
      const insert = (raw: string) => {
        const left = program.value.slice(0, start),
          right = program.value.slice(end);
        program.setRangeText(
          (endsDigit.test(left) ? " " : "") + raw + (startsDigit.test(right) ? " " : ""),
          start,
          end,
          "end",
        );
        program.scrollTop = program.scrollHeight;
        edit();
        save();
      };
      if (!op.includes("n") && !op.includes("xx")) {
        insert(op);
        return;
      }
      const length = op.includes("n") ? 1 : 2;
      text("question", op + " · Enter " + (length === 1 ? "one hex digit" : "a hex byte"));
      value.value = "";
      value.maxLength = length;
      value.pattern = "[a-fA-F0-9]{" + length + "}";
      dialog.returnValue = "";
      dialog.addEventListener(
        "close",
        () => {
          if (dialog.returnValue === "insert") insert(op.replace(placeholder, value.value));
        },
        { once: true },
      );
      dialog.showModal();
    });
    el("ops").append(button);
  }
  setupComparison(p, () => best);
  edit();
  el("game").hidden = false;
  el("loading").hidden = true;
}
export function boot() {
  loadPuzzle(id === undefined ? undefined : Number(id), base)
    .then(play)
    .catch((e) => {
      text("loading", "Could not load this puzzle. " + e.message);
      el("retry").hidden = false;
    });
}
