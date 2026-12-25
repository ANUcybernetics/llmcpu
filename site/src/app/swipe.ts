export function swipeDirection(dx: number, dy: number, elapsed: number) {
  if (elapsed > 500 || Math.abs(dx) < 52 || Math.abs(dx) < 2 * Math.abs(dy)) return undefined;
  return dx < 0 ? "step" : "back";
}

export function enableSwipes(panel: HTMLElement, move: (action: "step" | "back") => void) {
  let start: PointerEvent | undefined;
  panel.addEventListener("pointerdown", (e) => {
    if (
      e.pointerType !== "touch" ||
      !e.isPrimary ||
      e.clientX < 24 ||
      e.clientX > window.innerWidth - 24
    ) {
      start = undefined;
      return;
    }
    start = e;
  });
  panel.addEventListener("pointercancel", () => {
    start = undefined;
  });
  panel.addEventListener("pointerup", (e) => {
    const from = start;
    start = undefined;
    if (!from || from.pointerId !== e.pointerId || window.getSelection()?.isCollapsed === false)
      return;
    const action = swipeDirection(
      e.clientX - from.clientX,
      e.clientY - from.clientY,
      e.timeStamp - from.timeStamp,
    );
    if (action) move(action);
  });
}
