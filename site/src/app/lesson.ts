import { parse, step, reset, printable, hex, type Puzzle } from "llmcpu";

export const actions = [
  ["10 48", "Load H"],
  ["10 40", "Load @"],
  ["10 4f", "Load O"],
  ["40", "Print once"],
  ["41", "Print twice"],
  ["42", "Print × 3"],
  ["23", "Add 3"],
  ["27", "Add 7"],
  ["33", "Subtract 3"],
  ["37", "Subtract 7"],
  ["ff", "Halt"],
] as const;

// Run the prefix one instruction at a time. Falling off the end is fine
// while the player is still building the program.
export function lesson(p: Puzzle, program: string[]) {
  let state = reset(p.spec);
  const bytes = program.length ? parse(program.join(" ")) : new Uint8Array();
  while (!state.reason && state.pc < bytes.length) state = step(p.spec, bytes, state);
  const target = printable(p.challenge.output);
  const output = printable(state.output);
  const a = state.registers.A;
  const next = target[output.length];
  const done = state.reason === "halt" && target === output;
  const detail = { state, output, done };
  function prompt(title: string, task: string, choices: string[], hint: string) {
    return { ...detail, title, task, choices, hint };
  }
  if (done)
    return prompt(
      "You printed HELLO!",
      "You halted after the last letter. On today’s machine, tap instructions or type the hex bytes, then press Run. Once it works, see how many bytes you can save.",
      [],
      "",
    );
  if (!target.startsWith(output) || state.reason || bytes.length >= 250) {
    const reason =
      state.reason === "halt"
        ? "The machine stopped before printing the whole word."
        : !target.startsWith(output)
          ? "The output no longer matches the start of HELLO."
          : "You’re out of room.";
    return prompt("Try that again", reason + " Undo the last instruction and try another.", [], "");
  }
  if (!program.length)
    return prompt(
      "Load the first letter",
      "A is a register. It holds one number. The number under each letter is its code in hexadecimal (hex). Choose the instruction that puts H in A.",
      ["10 40", "10 48", "10 4f"],
      "Each pair of hex digits is a byte. The first byte 10 means load. The next byte is the value. H is 48 in hex.",
    );
  if (!next)
    return prompt(
      "Stop the machine",
      "That’s the whole word. End the program without printing another letter.",
      ["40", "ff", "41"],
      "The halt instruction is ff.",
    );
  if (next === "H" && a !== 72)
    return prompt(
      "Look at A",
      "A now holds " + hex(a) + ". Loading a new byte replaces it. Find the code under H.",
      ["10 40", "10 48", "10 4f"],
      "Choose 10 48 to put H in A.",
    );
  if (next.charCodeAt(0) === a) {
    const twice = target.slice(output.length).startsWith("LL");
    return prompt(
      twice ? "Two letters, one byte" : "Print " + next,
      twice
        ? "The last digit of 4n tells the computer how many extra copies to print. Can you print both Ls in one go?"
        : "A holds " +
            hex(a) +
            " (“" +
            next +
            "”). Printing copies the letter to the output and leaves A alone. How many copies do you need?",
      ["40", "41", "42"],
      twice
        ? "41 prints the letter once plus one extra. Two separate 40 instructions work too."
        : "Choose 40 to print one copy.",
    );
  }
  const delta = next.charCodeAt(0) - a;
  if (Math.abs(delta) !== 3 && Math.abs(delta) !== 7) {
    return prompt(
      "Check the register",
      "A is now " +
        hex(a) +
        ". The next letter is " +
        next +
        " (" +
        hex(next.charCodeAt(0)) +
        "). Undo the last change to try a different direction.",
      [],
      "",
    );
  }
  const change = delta > 0 ? "add" : "subtract";
  return prompt(
    "Make " + next,
    "A still holds " +
      hex(a) +
      ". Change it to " +
      hex(next.charCodeAt(0)) +
      " for " +
      next +
      ". The first digit tells you to add (2) or subtract (3). The second gives the amount.",
    ["23", "33", "27", "37"],
    (next === "L" ? "Hex counts 8, 9, a, b, c, d, e, f. " : "") +
      "The gap is " +
      Math.abs(delta) +
      ". Choose " +
      (delta > 0 ? "2" : "3") +
      Math.abs(delta) +
      " to " +
      change +
      " " +
      Math.abs(delta) +
      ".",
  );
}
