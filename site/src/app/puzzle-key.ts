import type { Puzzle } from "llmcpu";
// The demo and Staircase predate namespaced drafts. Later IDs had preview machines.
export function storageKey(p: Puzzle) {
  const prefix = "llmcpu:" + p.version + ":" + p.id;
  return p.id > 1 ? prefix + ":" + p.name : prefix;
}
