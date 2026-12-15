"use client";

import {
  executeTurnstile,
  loadTurnstileScript,
  prefetchTurnstileToken,
  resetTurnstileLoaderState,
} from "./turnstile";

/**
 * Compatibility shims delegating legacy reCAPTCHA helper imports to Cloudflare Turnstile.
 */
export const resetRecaptchaLoaderState = resetTurnstileLoaderState;

export const loadRecaptchaScript = (
  siteKey: string,
  prefetchAction?: string
): Promise<void> => {
  const effectiveKey = siteKey || process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";
  return loadTurnstileScript(effectiveKey).then(() => {
    if (prefetchAction) {
      void prefetchTurnstileToken(prefetchAction);
    }
  });
};

export const executeRecaptcha = (action: string): Promise<string> =>
  executeTurnstile(action);
