import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import axios, { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from "axios";
import Cookies from "js-cookie";
import {
  PARENT_REFRESH_TOKEN_KEY,
  PARENT_TOKEN_KEY,
  PARENT_USER_KEY,
  REFRESH_TOKEN_KEY,
  TOKEN_KEY,
  USER_KEY,
} from "../constants";

function make401Error(config: InternalAxiosRequestConfig): AxiosError {
  return new AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, undefined, {
    status: 401,
    statusText: "Unauthorized",
    headers: {},
    config,
    data: { message: "Unauthenticated." },
  });
}

describe("axios response interceptor – 401 & refresh handling", () => {
  const originalLocation = window.location;
  let replaceMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
    replaceMock = vi.fn();

    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        pathname: "/ar/student",
        protocol: "https:",
        replace: replaceMock,
      },
    });

    Cookies.remove(TOKEN_KEY, { path: "/" });
    Cookies.remove(REFRESH_TOKEN_KEY, { path: "/" });
    Cookies.remove(USER_KEY, { path: "/" });
    Cookies.remove(PARENT_TOKEN_KEY, { path: "/" });
    Cookies.remove(PARENT_REFRESH_TOKEN_KEY, { path: "/" });
    Cookies.remove(PARENT_USER_KEY, { path: "/" });
  });

  afterEach(() => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
  });

  it("clears all auth cookies including USER_KEY and redirects to login once on concurrent 401s with no refresh token", async () => {
    Cookies.set(TOKEN_KEY, "expired-token", { path: "/" });
    Cookies.set(USER_KEY, JSON.stringify({ id: 1, role: "student" }), { path: "/" });
    Cookies.set(PARENT_TOKEN_KEY, "parent-token", { path: "/" });

    const { default: api } = await import("../axios");

    const failingAdapter: AxiosAdapter = async (config) => {
      throw make401Error(config);
    };
    api.defaults.adapter = failingAdapter;

    const results = await Promise.allSettled([
      api.get("/student/dashboard"),
      api.get("/student/warnings"),
      api.get("/ads"),
    ]);

    expect(results.every((r) => r.status === "rejected")).toBe(true);
    expect(Cookies.get(TOKEN_KEY)).toBeUndefined();
    expect(Cookies.get(REFRESH_TOKEN_KEY)).toBeUndefined();
    expect(Cookies.get(USER_KEY)).toBeUndefined();
    expect(Cookies.get(PARENT_TOKEN_KEY)).toBeUndefined();
    expect(replaceMock).toHaveBeenCalledTimes(1);
    expect(replaceMock).toHaveBeenCalledWith("/ar/login");
  });

  it("does not store undefined token and clears auth cookies when refresh response has no valid access_token", async () => {
    Cookies.set(TOKEN_KEY, "expired-token", { path: "/" });
    Cookies.set(REFRESH_TOKEN_KEY, "refresh-123", { path: "/" });
    Cookies.set(USER_KEY, JSON.stringify({ id: 1, role: "student" }), { path: "/" });

    vi.spyOn(axios, "post").mockResolvedValueOnce({
      data: { success: true, data: {} },
    });

    const { default: api } = await import("../axios");
    api.defaults.adapter = async (config) => {
      throw make401Error(config);
    };

    await expect(api.get("/student/dashboard")).rejects.toThrow("Invalid refresh response");

    expect(Cookies.get(TOKEN_KEY)).toBeUndefined();
    expect(Cookies.get(REFRESH_TOKEN_KEY)).toBeUndefined();
    expect(Cookies.get(USER_KEY)).toBeUndefined();
    expect(replaceMock).toHaveBeenCalledTimes(1);
    expect(replaceMock).toHaveBeenCalledWith("/ar/login");
  });
});
