import { describe, expect, it } from "vitest";

function scoreDown(current: { left: number; right: number; cy: number }, candidate: { left: number; right: number; cy: number; cx: number }, currentCx: number) {
  const dy = Math.abs(candidate.cy - current.cy);
  const overlaps = candidate.left < current.right && candidate.right > current.left;
  const secondary = overlaps ? 0 : Math.abs(candidate.cx - currentCx);
  return dy + secondary * 2;
}

describe("spatial down preference", () => {
  it("prefers a wide field that overlaps the current control", () => {
    const bug = { left: 56, right: 476, cy: 196 };
    const message = { left: 56, right: 1256, cy: 371, cx: 656 };
    const diagnostics = { left: 56, right: 600, cy: 511, cx: 328 };
    expect(scoreDown(bug, message, 266)).toBeLessThan(scoreDown(bug, diagnostics, 266));
  });
});
