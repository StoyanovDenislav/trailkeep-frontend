import { afterEach, describe, expect, it, vi } from "vitest";
import { existingGroup, inGroup, inviteGroup, loadChoice, memberCount, saveChoice } from "@/groups.js";

const groups = [
  { id: 1, name: "Family", members: [{ username: "ana" }, { username: "bo" }] },
  { id: 2, name: "Climbing", members: [{ username: "bo" }] },
];
const people = [
  { username: "ana", device: "phone" },
  { username: "bo", device: "phone" },
  { username: "bo", device: "tablet" },
  { username: "cy", device: "phone" },
];

describe("group filtering", () => {
  it("keeps only members of the chosen group, every device", () => {
    expect(inGroup(people, groups, 2).map((p) => p.device)).toEqual(["phone", "tablet"]);
    expect(inGroup(people, groups, "1").map((p) => p.username)).toEqual(["ana", "bo", "bo"]);
  });
  it("shows everyone for null or a group that is gone", () => {
    expect(inGroup(people, groups, null)).toBe(people);
    expect(inGroup(people, groups, 9)).toBe(people);
  });
});

describe("selection", () => {
  it("falls back to everyone when the remembered group no longer exists", () => {
    expect(existingGroup(groups, "2")).toBe(2);
    expect(existingGroup(groups, "9")).toBe(null);
    expect(existingGroup(groups, null)).toBe(null);
  });
  it("counts members", () => {
    expect(memberCount(groups[0])).toBe("2 people");
    expect(memberCount(groups[1])).toBe("1 person");
  });
  it("picks the invite group, or asks when there are several", () => {
    expect(inviteGroup(groups, 2)).toBe(2);
    expect(inviteGroup(groups, null)).toBe(null);
    expect(inviteGroup([groups[1]], null)).toBe(2);
  });
});

describe("remembered choice", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("round-trips through localStorage", () => {
    const m = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (k) => m.get(k) ?? null,
      setItem: (k, v) => m.set(k, v),
      removeItem: (k) => m.delete(k),
    });
    saveChoice(2);
    expect(loadChoice()).toBe("2");
    saveChoice(null);
    expect(loadChoice()).toBe(null);
  });
  it("works when storage is blocked", () => {
    vi.stubGlobal("localStorage", undefined); // any access throws
    expect(() => saveChoice(1)).not.toThrow();
    expect(loadChoice()).toBe(null);
  });
});
