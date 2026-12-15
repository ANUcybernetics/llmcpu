const key = "llmcpu:tutorial";
export function dismissTutorial() {
  try {
    localStorage.setItem(key, "done");
  } catch {
    /* Still playable without storage. */
  }
}
export function offerTutorial(solved: boolean) {
  const banner = document.getElementById("welcome")!;
  const skip = document.getElementById("skip")!;
  if (solved) {
    dismissTutorial();
    return;
  }
  try {
    if (localStorage.getItem(key)) return;
  } catch {
    /* Show the invitation. */
  }
  banner.hidden = false;
  skip.addEventListener("click", () => {
    banner.hidden = true;
    dismissTutorial();
    document.getElementById("program")?.focus();
  });
}
