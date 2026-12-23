import { describe, expect, it } from "vitest";
import { activityStatus, ago, initials, sosTitle, statusLine } from "@/status.js";
import { findStops } from "@/trail.js";

const now = 1_000_000;

describe("status lines", () => {
  it("puts SOS before everything, even on an old report", () => {
    const sos = statusLine({ act: "vehicle", vel: 80, tst: now - 7200, sos: true }, now);
    expect(sos).toMatchObject({ text: "SOS", kind: "sos", stale: false });
    expect(sosTitle({ name: "Anna", sos: true, sosReason: "fall" })).toBe("SOS: Anna may have fallen");
    expect(sosTitle({ username: "sam", sos: true, sosReason: "crash" })).toBe("SOS: sam may have been in a crash");
    expect(sosTitle({ name: "Mila", sos: true })).toBe("SOS: Mila needs help");
  });

  it("words activities like the design system", () => {
    expect(activityStatus({ act: "vehicle", vel: 54.4, tst: now }, now).text).toBe("Driving at 54 km/h");
    expect(activityStatus({ act: "cycling", vel: 18, tst: now }, now).text).toBe("Cycling at 18 km/h");
    expect(activityStatus({ act: "walking", tst: now }, now).text).toBe("Walking");
    expect(activityStatus({ act: "still", inregions: ["Home"], tst: now }, now).text).toBe("At Home");
    expect(activityStatus({ act: "still", tst: now }, now).text).toBe("Stopped");
  });

  it("falls back for stock apps and stale reports", () => {
    expect(statusLine({ tst: now - 240 }, now).text).toBe("Last seen 4 min ago");
    const stale = statusLine({ act: "vehicle", vel: 80, tst: now - 7200 }, now);
    expect(stale.text).toBe("Last seen 2 h ago");
    expect(stale.stale).toBe(true);
    expect(statusLine({ inregions: ["Work"], tst: now - 60 }, now).text).toBe("At Work");
  });

  it("formats ages and initials", () => {
    expect(ago(now - 10, now)).toBe("Now");
    expect(ago(now - 3 * 86400, now)).toBe("3 d ago");
    expect(initials({ tid: "mp" })).toBe("MP");
    expect(initials({ name: "Anna Weber" })).toBe("AW");
  });
});

describe("stops", () => {
  const p = (lat, lon, tst) => ({ lat, lon, tst });
  it("finds a stop of 5+ minutes and ignores short pauses", () => {
    const points = [
      p(42.0, 23.0, 0),
      p(42.0001, 23.0001, 200), // within 60 m, only 200 s: not yet a stop
      p(42.01, 23.01, 400), // moved away
      p(42.01, 23.0101, 500),
      p(42.0101, 23.01, 900), // stayed 500 s within 60 m: a stop
      p(42.05, 23.05, 1000),
    ];
    const stops = findStops(points);
    expect(stops).toHaveLength(1);
    expect(stops[0].arrive).toBe(400);
    expect(stops[0].leave).toBe(900);
  });
});

import { appSetupLinkFromConfig } from "@/api.js";

describe("app setup link", () => {
  it("encodes the complete config (password included) so it decodes to the same JSON", () => {
    const config = {
      _type: "configuration",
      mode: 3,
      url: "http://x/pub",
      auth: true,
      username: "zoë",
      password: "pässword-123 ✓",
      deviceId: "phone",
      tid: "ZŁ",
    };
    const link = appSetupLinkFromConfig(config);
    expect(link.startsWith("owntracks:///config?inline=")).toBe(true);
    const b64 = decodeURIComponent(link.split("inline=")[1]);
    const json = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))));
    expect(json).toEqual(config);
  });
});
