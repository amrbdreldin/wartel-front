"use client";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: string | HTMLElement,
        options: {
          sitekey: string;
          action?: string;
          appearance?: "always" | "execute" | "interaction-only";
          execution?: "render" | "execute";
          size?: "normal" | "compact" | "flexible";
          theme?: "light" | "dark" | "auto";
          language?: string;
          callback?: (token: string) => void;
          "error-callback"?: (errorCode?: unknown) => void;
          "expired-callback"?: () => void;
        }
      ) => string | undefined;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

const TURNSTILE_SCRIPT_ID = "cloudflare-turnstile-script";
const TURNSTILE_CONTAINER_ID = "cf-turnstile-container";
const TURNSTILE_LOAD_TIMEOUT_MS = 10000;
const TURNSTILE_EXEC_TIMEOUT_MS = 15000;
// Turnstile tokens expire after 5 minutes; keep pre-warmed tokens for 4 minutes.
const TURNSTILE_PREFETCH_TTL_MS = 240_000;

let loadPromise: Promise<void> | null = null;
let loadedSiteKey: string | null = null;

const prefetchedTokens = new Map<string, { token: string; expiresAt: number }>();
const inFlightTokens = new Map<string, Promise<string>>();

/**
 * Resets internal loader and pre-warm cache state (used by unit tests).
 */
export const resetTurnstileLoaderState = (): void => {
  loadPromise = null;
  loadedSiteKey = null;
  prefetchedTokens.clear();
  inFlightTokens.clear();
};

/**
 * Dynamically loads the Cloudflare Turnstile script once.
 */
export const loadTurnstileScript = (siteKey?: string): Promise<void> => {
  const effectiveKey = siteKey ?? (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "");

  if (typeof window === "undefined" || !effectiveKey) {
    return Promise.resolve();
  }

  if (loadedSiteKey === effectiveKey && window.turnstile?.render) {
    return Promise.resolve();
  }

  if (loadPromise && loadedSiteKey === effectiveKey) {
    return loadPromise;
  }

  loadedSiteKey = effectiveKey;
  loadPromise = new Promise<void>((resolve, reject) => {
    const expectedSrc = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    const existingScript = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;

    if (existingScript && existingScript.src !== expectedSrc) {
      existingScript.remove();
    }

    let settled = false;
    const timeoutId = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        loadPromise = null;
        reject(new Error("Timed out loading Cloudflare Turnstile script"));
      }
    }, TURNSTILE_LOAD_TIMEOUT_MS);

    const finalizeReady = () => {
      if (!window.turnstile?.render) {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeoutId);
          loadPromise = null;
          reject(new Error("Cloudflare Turnstile global did not initialize"));
        }
        return;
      }

      if (!settled) {
        settled = true;
        window.clearTimeout(timeoutId);
        resolve();
      }
    };

    if (window.turnstile?.render && existingScript?.src === expectedSrc) {
      finalizeReady();
      return;
    }

    const script =
      existingScript && existingScript.src === expectedSrc
        ? existingScript
        : document.createElement("script");

    if (!script.parentNode) {
      script.id = TURNSTILE_SCRIPT_ID;
      script.src = expectedSrc;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    script.addEventListener("load", finalizeReady, { once: true });
    script.addEventListener(
      "error",
      () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeoutId);
          loadPromise = null;
          reject(new Error("Failed to load Cloudflare Turnstile script"));
        }
      },
      { once: true }
    );
  });

  return loadPromise;
};

/**
 * Renders an ephemeral interaction-only Turnstile widget and resolves with a single-use token.
 */
async function renderTurnstileWidget(action: string, siteKey: string): Promise<string> {
  await loadTurnstileScript(siteKey);

  return new Promise<string>((resolve) => {
    const turnstile = window.turnstile;
    if (!turnstile?.render) {
      resolve("");
      return;
    }

    let container = document.getElementById(TURNSTILE_CONTAINER_ID);
    if (!container) {
      container = document.createElement("div");
      container.id = TURNSTILE_CONTAINER_ID;
      container.style.position = "fixed";
      container.style.bottom = "16px";
      container.style.right = "16px";
      container.style.zIndex = "2147483647";
      document.body.appendChild(container);
    }

    const hostEl = document.createElement("div");
    container.appendChild(hostEl);

    let settled = false;
    let widgetId: string | undefined;

    const cleanup = () => {
      try {
        if (widgetId && turnstile.remove) {
          turnstile.remove(widgetId);
        }
      } catch {
        // Ignore widget removal errors during teardown
      }
      if (hostEl.parentNode) {
        hostEl.parentNode.removeChild(hostEl);
      }
    };

    const timeoutId = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        resolve("");
      }
    }, TURNSTILE_EXEC_TIMEOUT_MS);

    try {
      widgetId = turnstile.render(hostEl, {
        sitekey: siteKey,
        action,
        appearance: "interaction-only",
        execution: "render",
        callback: (token: string) => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timeoutId);
            cleanup();
            resolve(token || "");
          }
        },
        "error-callback": () => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timeoutId);
            cleanup();
            resolve("");
          }
        },
        "expired-callback": () => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timeoutId);
            cleanup();
            resolve("");
          }
        },
      });
    } catch (err) {
      console.error("[Turnstile] Render error:", err);
      if (!settled) {
        settled = true;
        window.clearTimeout(timeoutId);
        cleanup();
        resolve("");
      }
    }
  });
}

/**
 * Pre-warms a single-use Turnstile token in the background while the user fills the form.
 */
export const prefetchTurnstileToken = async (action: string): Promise<string> => {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

  if (typeof window === "undefined" || !siteKey) {
    return "";
  }

  const cached = prefetchedTokens.get(action);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.token;
  }
  prefetchedTokens.delete(action);

  const existingInFlight = inFlightTokens.get(action);
  if (existingInFlight) {
    return existingInFlight;
  }

  const promise = (async () => {
    try {
      const token = await renderTurnstileWidget(action, siteKey);
      if (token) {
        prefetchedTokens.set(action, {
          token,
          expiresAt: Date.now() + TURNSTILE_PREFETCH_TTL_MS,
        });
      }
      return token;
    } catch (error) {
      console.error("[Turnstile] Prefetch error:", error);
      return "";
    } finally {
      inFlightTokens.delete(action);
    }
  })();

  inFlightTokens.set(action, promise);
  return promise;
};

/**
 * Returns a pre-warmed Turnstile token immediately (0ms delay) if available,
 * awaits any in-flight prefetch, or renders a fresh widget on demand.
 */
export const executeTurnstile = async (action: string): Promise<string> => {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

  if (typeof window === "undefined" || !siteKey) {
    return "";
  }

  const cached = prefetchedTokens.get(action);
  if (cached) {
    prefetchedTokens.delete(action);
    if (Date.now() < cached.expiresAt) {
      return cached.token;
    }
  }

  const inFlight = inFlightTokens.get(action);
  if (inFlight) {
    const token = await inFlight;
    prefetchedTokens.delete(action);
    return token;
  }

  try {
    return await renderTurnstileWidget(action, siteKey);
  } catch (error) {
    console.error("[Turnstile] Execution error:", error);
    return "";
  }
};
