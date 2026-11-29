"use client";

import { useEffect } from "react";

const CSS_RECOVERY_STORAGE_KEY = "wartel_css_recovery_at";
const SW_RELOAD_STORAGE_KEY = "wartel_sw_reloaded_v2";
const CSS_RECOVERY_COOLDOWN_MS = 30_000;

/**
 * Registers the self-cleaning PWA service worker and recovers automatically
 * if a stale HTML/cache reference requests a deleted Next.js CSS bundle.
 */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleStylesheetError = (event: Event) => {
      const target = event.target;
      if (
        !(target instanceof HTMLLinkElement) ||
        target.rel !== "stylesheet" ||
        !target.href.includes("/_next/static/css/")
      ) {
        return;
      }

      if (navigator.onLine === false) return;

      try {
        const lastAttempt = Number(sessionStorage.getItem(CSS_RECOVERY_STORAGE_KEY) || "0");
        if (Date.now() - lastAttempt < CSS_RECOVERY_COOLDOWN_MS) {
          return;
        }
        sessionStorage.setItem(CSS_RECOVERY_STORAGE_KEY, String(Date.now()));
      } catch {
        // Proceed with reload even if sessionStorage is restricted
      }

      const clearCachesAndReload = async () => {
        try {
          if ("caches" in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((key) => caches.delete(key)));
          }
        } catch {
          // Ignore cache deletion errors
        }
        window.location.reload();
      };

      void clearCachesAndReload();
    };

    window.addEventListener("error", handleStylesheetError, true);

    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) {
      return () => {
        window.removeEventListener("error", handleStylesheetError, true);
      };
    }

    const hadController = Boolean(navigator.serviceWorker.controller);
    let registrationRef: ServiceWorkerRegistration | undefined;

    const handleControllerChange = () => {
      if (!hadController) return;
      try {
        if (sessionStorage.getItem(SW_RELOAD_STORAGE_KEY)) return;
        sessionStorage.setItem(SW_RELOAD_STORAGE_KEY, "1");
      } catch {
        // Proceed with single reload attempt
      }
      window.location.reload();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && registrationRef) {
        registrationRef.update().catch(() => {});
      }
    };

    navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((registration) => {
        registrationRef = registration;
        registration.update().catch(() => {});
      })
      .catch((error) => {
        console.warn("[PWA] Service worker registration failed:", error);
      });

    return () => {
      window.removeEventListener("error", handleStylesheetError, true);
      navigator.serviceWorker.removeEventListener("controllerchange", handleControllerChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  return null;
}

export default ServiceWorkerRegistrar;
