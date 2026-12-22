import { describe, expect, it } from "vitest";
import { TOUR_STEPS, cardPosition, visibleSteps } from "@/tour.js";

const vp = { width: 400, height: 800 };

describe("tour", () => {
  it("skips steps whose target is missing, hidden or off screen", () => {
    const rects = {
      ".panel": { left: 0, top: 600, width: 400, height: 200 },
      ".pill": { left: 100, top: 16, width: 140, height: 44 },
      ".globe": { left: 0, top: 0, width: 0, height: 0 }, // display: none
      ".invite": { left: 300, top: 900, width: 80, height: 44 }, // below the fold
    };
    expect(visibleSteps(TOUR_STEPS, rects, vp).map((s) => s.target)).toEqual([".panel", ".pill"]);
  });

  it("puts the card under the target, above it when there's no room, and keeps it on screen", () => {
    const card = { width: 300, height: 160 };
    expect(cardPosition({ left: 100, top: 16, width: 140, height: 44 }, card, vp)).toEqual({ left: 84, top: 72 });
    expect(cardPosition({ left: 0, top: 600, width: 400, height: 200 }, card, vp)).toEqual({ left: 16, top: 428 });
    expect(cardPosition({ left: 0, top: 50, width: 400, height: 740 }, card, vp)).toEqual({ left: 16, top: 624 });
  });
});
