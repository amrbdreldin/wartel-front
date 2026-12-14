"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Provider } from "react-redux";
import { Toaster } from "sonner";
import Cookies from "js-cookie";

import {
  COOKIE_EXPIRY_DAYS,
  PARENT_REFRESH_TOKEN_KEY,
  PARENT_TOKEN_KEY,
  PARENT_USER_KEY,
  REFRESH_TOKEN_KEY,
  TOKEN_KEY,
  USER_KEY,
} from "@/lib/constants";
import { getQueryClient } from "@/lib/react-query";
import { store } from "@/store";
import { FirebaseNotificationListener } from "@/components/providers/FirebaseNotificationListener";

const COOKIE_RENEW_STORAGE_KEY = "wartel_cookie_renewed_at";
const COOKIE_RENEW_INTERVAL_MS = 24 * 60 * 60 * 1000; // Once per day

// ============================================================
// Global Providers Wrapper
// ============================================================
interface ProvidersProps {
  children: React.ReactNode;
}

export default function Providers({ children }: ProvidersProps) {
  const [queryClient] = useState(() => getQueryClient());

  // Sliding cookie renewal: browsers cap cookies at 400 days, so refresh their expiry
  // once a day while the user is active to preserve the 5-year backend session.
  useEffect(() => {
    if (typeof window === "undefined") return;

    const token = Cookies.get(TOKEN_KEY);
    if (!token) return;

    try {
      const lastRenewed = Number(localStorage.getItem(COOKIE_RENEW_STORAGE_KEY) || "0");
      if (Date.now() - lastRenewed < COOKIE_RENEW_INTERVAL_MS) {
        return;
      }
      localStorage.setItem(COOKIE_RENEW_STORAGE_KEY, String(Date.now()));
    } catch {
      // Proceed even if localStorage is restricted
    }

    const isSecure = window.location.protocol === "https:";
    const cookieOpts: Cookies.CookieAttributes = {
      expires: COOKIE_EXPIRY_DAYS,
      path: "/",
      secure: isSecure,
      sameSite: "lax",
    };

    const keys = [
      TOKEN_KEY,
      REFRESH_TOKEN_KEY,
      USER_KEY,
      PARENT_TOKEN_KEY,
      PARENT_REFRESH_TOKEN_KEY,
      PARENT_USER_KEY,
    ];
    for (const key of keys) {
      const val = Cookies.get(key);
      if (val) {
        Cookies.set(key, val, cookieOpts);
      }
    }
  }, []);

  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        {children}
        <FirebaseNotificationListener />
        <Toaster
          position="bottom-right"
          richColors
          closeButton
          expand={false}
          visibleToasts={1}
          toastOptions={{
            duration: 4000,
            className: "text-base md:text-lg font-semibold py-4 px-5 shadow-xl rounded-xl border border-border/10",
            classNames: {
              title: "font-bold text-base md:text-[17px]",
              description: "text-sm font-medium opacity-90",
              closeButton: "scale-110",
            }
          }}
        />
        {/* <ReactQueryDevtools initialIsOpen={false} /> */}
      </QueryClientProvider>
    </Provider>
  );
}

