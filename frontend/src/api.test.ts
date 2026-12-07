// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest";
import { clearAuthTokens, hasAccessToken, saveAuthTokens, validateSession } from "./api";

const tokens = { access: "test-access-token", refresh: "test-refresh-token" };

afterEach(() => {
  clearAuthTokens();
});

describe("authentication session storage", () => {
  it("keeps the session tab-scoped when remember me is unchecked", () => {
    saveAuthTokens(tokens, false);

    expect(sessionStorage.getItem("sportix_access")).toBe(tokens.access);
    expect(sessionStorage.getItem("sportix_refresh")).toBe(tokens.refresh);
    expect(localStorage.getItem("sportix_access")).toBeNull();
    expect(hasAccessToken()).toBe(true);
  });

  it("persists the session on this device when remember me is checked", () => {
    saveAuthTokens(tokens, true);

    expect(localStorage.getItem("sportix_access")).toBe(tokens.access);
    expect(localStorage.getItem("sportix_refresh")).toBe(tokens.refresh);
    expect(sessionStorage.getItem("sportix_access")).toBeNull();
    expect(hasAccessToken()).toBe(true);
  });

  it("clears credentials from both storage locations", () => {
    localStorage.setItem("sportix_access", tokens.access);
    sessionStorage.setItem("sportix_refresh", tokens.refresh);

    clearAuthTokens();

    expect(localStorage.getItem("sportix_access")).toBeNull();
    expect(sessionStorage.getItem("sportix_refresh")).toBeNull();
    expect(hasAccessToken()).toBe(false);
  });

  it("does not validate a session when no access token exists", async () => {
    await expect(validateSession()).resolves.toBe(false);
  });
});
