import { afterEach, describe, expect, it, vi } from "vitest";
import { addableTo, groupSecret, phoneMeta, usernameFrom } from "@/admin.js";
import { SignInError, SignedOut, createGroupInvite, deleteUser, getUsers, resetTwoStep, signIn } from "@/api.js";

describe("authenticator secret", () => {
  it("groups in fours for typing by hand", () => {
    expect(groupSecret("JBSWY3DPEHPK3PXPAB")).toBe("JBSW Y3DP EHPK 3PXP AB");
    expect(groupSecret("JBSW Y3DP")).toBe("JBSW Y3DP");
    expect(groupSecret("")).toBe("");
    expect(groupSecret(undefined)).toBe("");
  });
});

describe("phone line", () => {
  it("says when it was last used", () => {
    expect(phoneMeta({ createdAt: 0, lastUsedAt: null }, 100)).toMatch(/^Never used · added /);
    expect(phoneMeta({ createdAt: 0, lastUsedAt: 90 }, 100)).toMatch(/^Used just now · /);
    expect(phoneMeta({ createdAt: 0, lastUsedAt: 100 }, 100 + 7200)).toMatch(/^Used 2 h ago · /);
  });
});

describe("username suggestion", () => {
  it("lowercases, drops accents and joins words with dashes", () => {
    expect(usernameFrom("Mila Ivanova")).toBe("mila-ivanova");
    expect(usernameFrom("  André  Lopez! ")).toBe("andre-lopez");
    expect(usernameFrom("Анна")).toBe(""); // nothing usable: they type their own
    expect(usernameFrom("x".repeat(40))).toHaveLength(32);
  });
});

describe("people who can join a group", () => {
  it("leaves out members and admins", () => {
    const users = [
      { username: "mila", admin: false },
      { username: "dan", admin: false },
      { username: "root", admin: true },
    ];
    const group = { id: 1, name: "Family", members: [{ username: "mila", name: "Mila" }] };
    expect(addableTo(group, users).map((u) => u.username)).toEqual(["dan"]);
  });
});

describe("admin api", () => {
  afterEach(() => vi.unstubAllGlobals());
  const reply = (status, body = "") => vi.stubGlobal("fetch", vi.fn(async () => new Response(body || null, { status })));

  it("resolves 204 to null and sends DELETE to the encoded path", async () => {
    reply(204);
    expect(await deleteUser("a b")).toBeNull();
    expect(fetch).toHaveBeenCalledWith("/api/admin/users/a%20b", expect.objectContaining({ method: "DELETE" }));
  });

  it("returns JSON bodies", async () => {
    reply(200, JSON.stringify({ url: "http://x/join/1", expiresAt: 5 }));
    expect(await createGroupInvite(3)).toEqual({ url: "http://x/join/1", expiresAt: 5 });
  });

  it("posts reset-2fa", async () => {
    reply(204);
    expect(await resetTwoStep("mila")).toBeNull();
    expect(fetch).toHaveBeenCalledWith("/api/admin/users/mila/reset-2fa", expect.objectContaining({ method: "POST" }));
  });

  it("throws SignedOut on 401 and the server's sentence otherwise", async () => {
    reply(401);
    await expect(getUsers()).rejects.toBeInstanceOf(SignedOut);
    reply(403, "Only admins can do that.\n");
    await expect(deleteUser("mila")).rejects.toThrow("Only admins can do that.");
  });
});

describe("sign-in", () => {
  afterEach(() => vi.unstubAllGlobals());
  const reply = (status, body) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));

  it("carries the next step and the enrollment secret", async () => {
    reply(401, { message: "Turn on two-step sign-in.", step: "enroll", secret: "ABCD", otpauthUrl: "otpauth://totp/x" });
    const e = await signIn("dana", "pw").catch((x) => x);
    expect(e).toBeInstanceOf(SignInError);
    expect(e).toMatchObject({ message: "Turn on two-step sign-in.", step: "enroll", secret: "ABCD", otpauthUrl: "otpauth://totp/x" });
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ username: "dana", password: "pw" });
  });

  it("sends the code and resolves to the user", async () => {
    reply(200, { username: "dana", name: "Dana", admin: false });
    expect(await signIn("dana", "pw", "123456")).toMatchObject({ username: "dana" });
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ username: "dana", password: "pw", code: "123456" });
  });

  it("has no step for a wrong password, and a fallback message for a body that isn't JSON", async () => {
    reply(401, { message: "Wrong username or password." });
    await expect(signIn("dana", "x")).rejects.toMatchObject({ message: "Wrong username or password.", step: undefined });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("oops", { status: 502 })));
    await expect(signIn("dana", "x")).rejects.toThrow("Sign-in failed. Try again.");
  });
});
