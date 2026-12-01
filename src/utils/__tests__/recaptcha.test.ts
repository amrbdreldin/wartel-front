import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  loadRecaptchaScript,
  executeRecaptcha,
  resetRecaptchaLoaderState,
} from "../recaptcha";

describe("recaptcha utility", () => {
  const originalSiteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;

  beforeEach(() => {
    resetRecaptchaLoaderState();
    document.head.innerHTML = "";
    delete window.grecaptcha;
    process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY = "test-site-key";
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY = originalSiteKey;
    vi.restoreAllMocks();
  });

  it("returns early when site key is empty", async () => {
    await loadRecaptchaScript("");
    expect(document.getElementById("google-recaptcha-v3-script")).toBeNull();
  });

  it("injects the reCAPTCHA v3 script once and resolves when grecaptcha is ready", async () => {
    const loadPromise = loadRecaptchaScript("test-site-key");
    const script = document.getElementById(
      "google-recaptcha-v3-script"
    ) as HTMLScriptElement | null;

    expect(script).not.toBeNull();
    expect(script?.src).toBe(
      "https://www.google.com/recaptcha/api.js?render=test-site-key"
    );

    window.grecaptcha = {
      ready: (cb: () => void) => cb(),
      execute: vi.fn().mockResolvedValue("mock-token"),
    };

    script?.dispatchEvent(new Event("load"));
    await expect(loadPromise).resolves.toBeUndefined();

    // Subsequent call does not append a duplicate script tag
    await loadRecaptchaScript("test-site-key");
    expect(
      document.querySelectorAll("#google-recaptcha-v3-script").length
    ).toBe(1);
  });

  it("executes grecaptcha.execute with the given action and returns token", async () => {
    const executeMock = vi.fn().mockResolvedValue("token-123");
    window.grecaptcha = {
      ready: (cb: () => void) => cb(),
      execute: executeMock,
    };

    // Pre-mark script as present so loadRecaptchaScript immediately initializes
    const script = document.createElement("script");
    script.id = "google-recaptcha-v3-script";
    script.src =
      "https://www.google.com/recaptcha/api.js?render=test-site-key";
    document.head.appendChild(script);

    const token = await executeRecaptcha("login");

    expect(token).toBe("token-123");
    expect(executeMock).toHaveBeenCalledWith("test-site-key", {
      action: "login",
    });
  });

  it("returns empty string when NEXT_PUBLIC_RECAPTCHA_SITE_KEY is missing", async () => {
    process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY = "";
    const token = await executeRecaptcha("login");
    expect(token).toBe("");
  });

  it("returns empty string without throwing if grecaptcha.execute rejects", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    window.grecaptcha = {
      ready: (cb: () => void) => cb(),
      execute: vi.fn().mockRejectedValue(new Error("network error")),
    };

    const script = document.createElement("script");
    script.id = "google-recaptcha-v3-script";
    script.src =
      "https://www.google.com/recaptcha/api.js?render=test-site-key";
    document.head.appendChild(script);

    const token = await executeRecaptcha("login");
    expect(token).toBe("");
    expect(consoleErrorSpy).toHaveBeenCalled();
  });
});
