import { expect, it } from "vitest";
import { swipeDirection } from "../src/app/swipe";
it("only steps for deliberate horizontal swipes", () => {
  expect(swipeDirection(-90, 12, 190)).toBe("step");
  expect(swipeDirection(100, -10, 220)).toBe("back");
  expect(swipeDirection(-45, 0, 100)).toBeUndefined();
  expect(swipeDirection(120, 95, 240)).toBeUndefined();
  expect(swipeDirection(90, 0, 650)).toBeUndefined();
});
