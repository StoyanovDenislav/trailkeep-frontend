import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import en from "@/locales/en.json";
import { TOUR_STEPS } from "@/tour.js";

// Every message key written in src/ exists in en.json, and every en.json key is used somewhere
const src = join(__dirname, "../src");
const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(join(dir, d.name)) : [join(dir, d.name)]));
const code = files(src)
  .filter((f) => /\.(js|vue)$/.test(f))
  .map((f) => readFileSync(f, "utf8"))
  .join("\n");
const namespaces = [...new Set(Object.keys(en).map((k) => k.split(".")[0]))].join("|");
// Quoted strings that look like keys; v-model="person.name" in the admin panel is a variable, not a key
const used = new Set(
  [...code.matchAll(new RegExp(`(?<!v-model=)["'\`]((?:${namespaces})\\.[\\w.]+)["'\`]`, "g"))].map((m) => m[1]).filter((k) => !/\.(js|vue|json)$/.test(k)),
);
TOUR_STEPS.forEach((s) => used.add(s.title).add(s.body));

describe("en.json", () => {
  it("has every key the code uses", () => {
    expect([...used].filter((k) => !(k in en))).toEqual([]);
  });
  it("has no unused keys", () => {
    expect(Object.keys(en).filter((k) => !used.has(k))).toEqual([]);
  });
  it("gives every plural an 'other' form with {count}", () => {
    const plurals = Object.entries(en).filter(([, v]) => typeof v === "object");
    expect(plurals.length).toBeGreaterThan(0);
    plurals.forEach(([, v]) => expect(v.other).toContain("{count}"));
  });
  it("finds t() calls with keys", () => {
    expect(used.has("signIn.signIn")).toBe(true);
    expect(used.size).toBeGreaterThan(150);
  });
});
