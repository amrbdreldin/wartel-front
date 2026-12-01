"use client";

declare global {
  interface Window {
    grecaptcha?: {
      ready: (callback: () => void) => void;
      execute: (siteKey: string, options: { action: string }) => Promise<string>;
    };
  }
}

const RECAPTCHA_SCRIPT_ID = "google-recaptcha-v3-script";
const RECAPTCHA_TIMEOUT_MS = 10000;

let loadPromise: Promise<void> | null = null;
let loadedSiteKey: string | null = null;

/**
 * Resets internal loader state (used by unit tests).
 */
export const resetRecaptchaLoaderState = (): void => {
  loadPromise = null;
  loadedSiteKey = null;
};

/**
 * Dynamically loads the Google reCAPTCHA v3 script for the given site key.
 */
export const loadRecaptchaScript = (siteKey: string): Promise<void> => {
  if (typeof window === "undefined" || !siteKey) {
    return Promise.resolve();
  }

  if (loadedSiteKey === siteKey && window.grecaptcha?.ready) {
    return Promise.resolve();
  }

  if (loadPromise && loadedSiteKey === siteKey) {
    return loadPromise;
  }

  loadedSiteKey = siteKey;
  loadPromise = new Promise<void>((resolve, reject) => {
    const existingScript = document.getElementById(RECAPTCHA_SCRIPT_ID) as HTMLScriptElement | null;
    const expectedSrc = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`;

    if (existingScript && existingScript.src !== expectedSrc) {
      existingScript.remove();
    }

    let settled = false;
    const timeoutId = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        loadPromise = null;
        reject(new Error("Timed out loading Google reCAPTCHA script"));
      }
    }, RECAPTCHA_TIMEOUT_MS);

    const finalizeReady = () => {
      const grecaptcha = window.grecaptcha;
      if (!grecaptcha?.ready) {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeoutId);
          loadPromise = null;
          reject(new Error("Google reCAPTCHA global did not initialize"));
        }
        return;
      }

      grecaptcha.ready(() => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeoutId);
          resolve();
        }
      });
    };

    if (window.grecaptcha?.ready && existingScript?.src === expectedSrc) {
      finalizeReady();
      return;
    }

    const script =
      existingScript && existingScript.src === expectedSrc
        ? existingScript
        : document.createElement("script");

    if (!script.parentNode) {
      script.id = RECAPTCHA_SCRIPT_ID;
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
          reject(new Error("Failed to load Google reCAPTCHA script"));
        }
      },
      { once: true }
    );
  });

  return loadPromise;
};

/**
 * Executes reCAPTCHA v3 for the given action and returns a verification token.
 */
export const executeRecaptcha = async (action: string): Promise<string> => {
  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || "";

  if (typeof window === "undefined" || !siteKey) {
    return "";
  }

  try {
    await loadRecaptchaScript(siteKey);

    return await new Promise<string>((resolve, reject) => {
      const grecaptcha = window.grecaptcha;
      if (!grecaptcha?.ready || !grecaptcha?.execute) {
        reject(new Error("Google reCAPTCHA is not available"));
        return;
      }

      let settled = false;
      const timeoutId = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error("Timed out executing Google reCAPTCHA"));
        }
      }, RECAPTCHA_TIMEOUT_MS);

      grecaptcha.ready(() => {
        grecaptcha
          .execute(siteKey, { action })
          .then((token) => {
            if (!settled) {
              settled = true;
              window.clearTimeout(timeoutId);
              resolve(token || "");
            }
          })
          .catch((err) => {
            if (!settled) {
              settled = true;
              window.clearTimeout(timeoutId);
              reject(err);
            }
          });
      });
    });
  } catch (error) {
    console.error("[reCAPTCHA] Execution error:", error);
    return "";
  }
};
