import { describe, expect, it } from "vitest";
import { MAX_AHEAD_S, STALE_S, glide, predict } from "@/predict.js";

const at = (over) => ({ lat: 50, lon: 10, tst: 1000, vel: 36, cog: 0, ...over });

describe("smooth markers", () => {
  it("carries a moving dot along its heading at its speed", () => {
    const [lat, lon] = predict(at(), 1010); // 10 m/s for 10 s = 100 m north
    expect(lat).toBeCloseTo(50 + 100 / 111195, 6);
    expect(lon).toBe(10);
    expect(predict(at({ cog: 90 }), 1010)[1]).toBeGreaterThan(10);
  });

  it("goes no further than MAX_AHEAD_S past the fix", () => {
    expect(predict(at(), 1000 + 120)).toEqual(predict(at(), 1000 + MAX_AHEAD_S));
  });

  it("shows the real spot when slow, stale or in SOS", () => {
    expect(predict(at({ vel: 5 }), 1010)).toEqual([50, 10]);
    expect(predict(at(), 1000 + STALE_S)).toEqual([50, 10]);
    expect(predict(at({ sos: true }), 1010)).toEqual([50, 10]);
    expect(predict(at({ vel: undefined }), 1010)).toEqual([50, 10]);
  });

  it("glides part of the way each step", () => {
    expect(glide([0, 0], [1, 2], 0.5)).toEqual([0.5, 1]);
  });
});
