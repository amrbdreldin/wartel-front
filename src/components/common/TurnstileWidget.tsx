"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { loadTurnstileScript } from "@/utils/turnstile";
import { cn } from "@/lib/utils";

export interface TurnstileWidgetHandle {
  reset: () => void;
}

interface TurnstileWidgetProps {
  action: string;
  onToken: (token: string) => void;
  className?: string;
}

export const TurnstileWidget = forwardRef<TurnstileWidgetHandle, TurnstileWidgetProps>(
  function TurnstileWidget({ action, onToken, className }, ref) {
    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";
    const containerRef = useRef<HTMLDivElement | null>(null);
    const widgetIdRef = useRef<string | null>(null);
    const onTokenRef = useRef(onToken);

    useEffect(() => {
      onTokenRef.current = onToken;
    }, [onToken]);

    useImperativeHandle(ref, () => ({
      reset: () => {
        onTokenRef.current("");
        if (widgetIdRef.current && typeof window !== "undefined" && window.turnstile?.reset) {
          try {
            window.turnstile.reset(widgetIdRef.current);
          } catch {
            // Ignore reset errors if widget was already unmounted
          }
        }
      },
    }));

    useEffect(() => {
      if (!siteKey || typeof window === "undefined") {
        return;
      }

      let cancelled = false;

      loadTurnstileScript(siteKey)
        .then(() => {
          if (cancelled || !containerRef.current || !window.turnstile?.render) {
            return;
          }

          containerRef.current.innerHTML = "";
          const widgetId = window.turnstile.render(containerRef.current, {
            sitekey: siteKey,
            action,
            appearance: "always",
            size: "flexible",
            theme: "auto",
            callback: (token: string) => {
              onTokenRef.current(token || "");
            },
            "expired-callback": () => {
              onTokenRef.current("");
              if (widgetIdRef.current && window.turnstile?.reset) {
                try {
                  window.turnstile.reset(widgetIdRef.current);
                } catch {
                  // Ignore expired reset error
                }
              }
            },
            "error-callback": () => {
              onTokenRef.current("");
            },
          });

          widgetIdRef.current = widgetId ?? null;
        })
        .catch((err) => {
          console.error("[Turnstile] Inline widget load error:", err);
          onTokenRef.current("");
        });

      return () => {
        cancelled = true;
        onTokenRef.current("");
        if (widgetIdRef.current && typeof window !== "undefined" && window.turnstile?.remove) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // Ignore cleanup errors on unmount
          }
          widgetIdRef.current = null;
        }
      };
    }, [siteKey, action]);

    if (!siteKey) {
      return null;
    }

    return (
      <div
        ref={containerRef}
        className={cn("w-full min-h-[65px] flex justify-center", className)}
      />
    );
  }
);
