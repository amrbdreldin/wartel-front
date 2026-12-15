import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  loadRecaptchaScript,
  executeRecaptcha,
  resetRecaptchaLoaderState,
} from "../recaptcha";
import {
  loadTurnstileScript,
  executeTurnstile,
  prefetchTurnstileToken,
  resetTurnstileLoaderState,
} from "../turnstile";

describe("turnstile utility (and recaptcha compatibility shim)", () => {
  const originalSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  beforeEach(() => {
    resetTurnstileLoaderState();
    resetRecaptchaLoaderState();
    document.head.innerHTML = "";
    document.body.innerHTML = "";
    delete window.turnstile;
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "test-turnstile-site-key";
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = originalSiteKey;
    vi.restoreAllMocks();
  });

  it("returns early when site key is empty", async () => {
    await loadTurnstileScript("");
    expect(document.getElementById("cloudflare-turnstile-script")).toBeNull();
  });

  it("injects the Turnstile script once and resolves when window.turnstile is ready", async () => {
    const loadPromise = loadTurnstileScript("test-turnstile-site-key");
    const script = document.getElementById(
      "cloudflare-turnstile-script"
    ) as HTMLScriptElement | null;

    expect(script).not.toBeNull();
    expect(script?.src).toBe(
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
    );

    window.turnstile = {
      render: vi.fn().mockReturnValue("widget-1"),
      reset: vi.fn(),
      remove: vi.fn(),
    };

    script?.dispatchEvent(new Event("load"));
    await expect(loadPromise).resolves.toBeUndefined();

    // Subsequent call does not append a duplicate script tag
    await loadRecaptchaScript("test-turnstile-site-key");
    expect(
      document.querySelectorAll("#cloudflare-turnstile-script").length
    ).toBe(1);
  });

  it("renders Turnstile with the given action, returns token, and removes widget", async () => {
    const removeMock = vi.fn();
    const renderMock = vi.fn((_el, opts) => {
      opts.callback?.("turnstile-token-123");
      return "widget-abc";
    });
    window.turnstile = {
      render: renderMock,
      reset: vi.fn(),
      remove: removeMock,
    };

    const script = document.createElement("script");
    script.id = "cloudflare-turnstile-script";
    script.src =
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    document.head.appendChild(script);

    const token = await executeRecaptcha("login");

    expect(token).toBe("turnstile-token-123");
    expect(renderMock).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      expect.objectContaining({
        sitekey: "test-turnstile-site-key",
        action: "login",
        appearance: "interaction-only",
      })
    );
    expect(removeMock).toHaveBeenCalledWith("widget-abc");
  });

  it("returns empty string when NEXT_PUBLIC_TURNSTILE_SITE_KEY is missing", async () => {
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "";
    const token = await executeTurnstile("login");
    expect(token).toBe("");
  });

  it("returns empty string without throwing if turnstile.render throws", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    window.turnstile = {
      render: vi.fn(() => {
        throw new Error("render error");
      }),
      reset: vi.fn(),
      remove: vi.fn(),
    };

    const script = document.createElement("script");
    script.id = "cloudflare-turnstile-script";
    script.src =
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    document.head.appendChild(script);

    const token = await executeTurnstile("login");
    expect(token).toBe("");
    expect(consoleErrorSpy).toHaveBeenCalled();
  });

  it("reuses a pre-warmed token on first executeTurnstile call and renders fresh on second", async () => {
    let callIdx = 0;
    const renderMock = vi.fn((_el, opts) => {
      callIdx += 1;
      opts.callback?.(`token-${callIdx}`);
      return `widget-${callIdx}`;
    });
    window.turnstile = {
      render: renderMock,
      reset: vi.fn(),
      remove: vi.fn(),
    };

    const script = document.createElement("script");
    script.id = "cloudflare-turnstile-script";
    script.src =
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    document.head.appendChild(script);

    await prefetchTurnstileToken("login");
    expect(renderMock).toHaveBeenCalledTimes(1);

    const firstToken = await executeTurnstile("login");
    expect(firstToken).toBe("token-1");
    expect(renderMock).toHaveBeenCalledTimes(1);

    const secondToken = await executeTurnstile("login");
    expect(secondToken).toBe("token-2");
    expect(renderMock).toHaveBeenCalledTimes(2);
  });
});
