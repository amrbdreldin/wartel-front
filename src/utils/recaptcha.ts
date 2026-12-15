"use client";

import {
  executeTurnstile,
  loadTurnstileScript,
  resetTurnstileLoaderState,
} from "./turnstile";

/**
 * Compatibility shims delegating legacy reCAPTCHA helper imports to Cloudflare Turnstile.
 */
export const resetRecaptchaLoaderState = resetTurnstileLoaderState;

export const loadRecaptchaScript = (siteKey: string): Promise<void> =>
  loadTurnstileScript(siteKey || process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "");

export const executeRecaptcha = (action: string): Promise<string> =>
  executeTurnstile(action);
