import { afterEach, describe, expect, it } from "vitest";
import { createApp, h } from "vue";
import { T, locale, matchLocale, messages, t } from "@/i18n.js";
import { escapeHtml } from "@/status.js";

afterEach(() => {
  locale.value = "en";
  delete messages.pl;
});

describe("t", () => {
  it("fills params and formats numbers for the language", () => {
    expect(t("status.driving", { speed: 54 })).toBe("Driving at 54 km/h");
    expect(t("person.summary.pointsDay", { count: 1234 })).toBe("1,234 points on this day. Hover a point for its time.");
    messages.pl = {};
    locale.value = "pl";
    expect(t("groups.memberCount", { count: 1234 })).toBe("1234 people"); // English text, Polish digits (no grouping under 10 000)
  });

  it("picks the plural form by the language's rules, including few and many", () => {
    expect(t("groups.memberCount", { count: 1 })).toBe("1 person");
    expect(t("groups.memberCount", { count: 2 })).toBe("2 people");
    messages.pl = { "groups.memberCount": { one: "{count} osoba", few: "{count} osoby", many: "{count} osób", other: "{count} osoby" } };
    locale.value = "pl";
    expect([1, 2, 5, 22, 25].map((count) => t("groups.memberCount", { count }))).toEqual([
      "1 osoba",
      "2 osoby",
      "5 osób",
      "22 osoby",
      "25 osób",
    ]);
  });

  it("falls back to English for a missing key, then to the key", () => {
    messages.pl = { "common.back": "Wstecz" };
    locale.value = "pl";
    expect(t("common.back")).toBe("Wstecz");
    expect(t("common.cancel")).toBe("Cancel");
    expect(t("no.such.key")).toBe("no.such.key");
  });

  it("fills slots in <T> and escapes text", () => {
    const el = document.createElement("div");
    createApp({ render: () => h(T, { k: "join.invited", params: { name: "<b>Mila</b>" } }, { group: () => h("strong", "Family") }) }).mount(el);
    expect(el.innerHTML).toBe("&lt;b&gt;Mila&lt;/b&gt; invited you to share locations with <strong>Family</strong>.");
  });
});

describe("language detection", () => {
  const codes = ["en", "de", "zh", "nb", "pt"];
  it("maps browser languages to ours", () => {
    expect(matchLocale(["zh-TW"], codes)).toBe("zh");
    expect(matchLocale(["nn"], codes)).toBe("nb");
    expect(matchLocale(["no-NO"], codes)).toBe("nb");
    expect(matchLocale(["pt-BR"], codes)).toBe("pt");
    expect(matchLocale(["fr-FR", "de-AT"], codes)).toBe("de");
    expect(matchLocale(["fr"], codes)).toBe("en");
    expect(matchLocale([], codes)).toBe("en");
  });
});

describe("escapeHtml", () => {
  it("makes a hostile name inert in a Leaflet HTML string", () => {
    const name = `"><img src=x onerror=alert(1)>`;
    const el = document.createElement("div");
    el.innerHTML = `<div aria-label="${escapeHtml(name)}">${escapeHtml(name)}</div>`;
    expect(el.querySelector("img")).toBeNull();
    expect(el.firstChild.getAttribute("aria-label")).toBe(name);
    expect(el.textContent).toBe(name);
  });
});

describe("relative times inside sentences", () => {
  it("lowercases 'Now' only when it sits inside a sentence", async () => {
    const { ago, statusLine } = await import("@/status.js");
    const now = 1_800_000_000;
    expect(ago(now - 5, now)).toBe("Now");
    expect(ago(now - 5, now, true)).toBe("now");
    expect(statusLine({ tst: now - 5, lat: 0, lon: 0 }, now).text).not.toContain("Now");
  });
});
