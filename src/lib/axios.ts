import axios, {
    type AxiosError,
    type AxiosResponse,
    type InternalAxiosRequestConfig
} from "axios";
import { toast } from "sonner";
import {
  API_BASE_URL,
  COOKIE_EXPIRY_DAYS,
  PARENT_REFRESH_TOKEN_KEY,
  PARENT_TOKEN_KEY,
  PARENT_USER_KEY,
  REFRESH_TOKEN_KEY,
  TOKEN_KEY,
  USER_KEY,
} from "./constants";
import Cookies from "js-cookie";


// ============================================================
// Axios Instance
// ============================================================
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

// ============================================================
// Request Interceptor – Attach Bearer Token
// ============================================================
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Only access Cookies in client
    if (typeof window !== "undefined") {
      const token = Cookies.get(TOKEN_KEY);
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error: AxiosError) => Promise.reject(error)
);

function isCurrentPagePublic(): boolean {
  if (typeof window === "undefined") return false;
  const path = window.location.pathname;
  const cleanPath = path.replace(/^\/(ar|en)(?=\/|$)/, "");
  return (
    cleanPath === "" ||
    cleanPath === "/" ||
    cleanPath.startsWith("/courses") ||
    cleanPath.startsWith("/qr") ||
    cleanPath.startsWith("/register") ||
    cleanPath.startsWith("/login") ||
    cleanPath.startsWith("/forgot-password") ||
    cleanPath.startsWith("/instructions")
  );
}

let isRedirectingToLogin = false;

function clearAuthCookies() {
  Cookies.remove(TOKEN_KEY, { path: "/" });
  Cookies.remove(REFRESH_TOKEN_KEY, { path: "/" });
  Cookies.remove(USER_KEY, { path: "/" });
  Cookies.remove(PARENT_TOKEN_KEY, { path: "/" });
  Cookies.remove(PARENT_REFRESH_TOKEN_KEY, { path: "/" });
  Cookies.remove(PARENT_USER_KEY, { path: "/" });
  if (typeof window !== "undefined") {
    try {
      sessionStorage.removeItem("wartel_fcm_synced");
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }
}

function getSafeLocale(): string {
  if (typeof window === "undefined") return "ar";
  const segment = window.location.pathname.split("/")[1];
  return segment === "ar" || segment === "en" ? segment : "ar";
}

function redirectToLoginOnce() {
  if (typeof window === "undefined" || isCurrentPagePublic() || isRedirectingToLogin) {
    return;
  }
  isRedirectingToLogin = true;
  window.location.replace(`/${getSafeLocale()}/login`);
}

// ============================================================
// Response Interceptor – Handle Errors & Refresh
// ============================================================
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: AxiosError) => void;
}> = [];

const processQueue = (error: AxiosError | null, token: string | null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token!);
    }
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response: AxiosResponse) => {
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };

    // Handle 401 – Attempt token refresh
    const isPublicEndpoint = originalRequest.url?.includes("/direct-join") || originalRequest.url?.includes("/groups/join");

    if (
      error.response?.status === 401 && 
      !originalRequest._retry &&
      !originalRequest.url?.includes("/login")
    ) {
      if (isPublicEndpoint) {
        // Public/Guest endpoint – clean invalid cookies and retry unauthenticated without redirecting to login
        originalRequest._retry = true;
        Cookies.remove(TOKEN_KEY, { path: "/" });
        Cookies.remove(REFRESH_TOKEN_KEY, { path: "/" });
        if (originalRequest.headers) {
          delete originalRequest.headers.Authorization;
        }
        return api(originalRequest);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (token: string) => {
              if (originalRequest.headers) {
                originalRequest.headers.Authorization = `Bearer ${token}`;
              }
              resolve(api(originalRequest));
            },
            reject,
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = Cookies.get(REFRESH_TOKEN_KEY);
        if (!refreshToken) {
          // No refresh token – session is completely expired. Clean up.
          processQueue(new Error("No refresh token") as unknown as AxiosError, null);
          isRefreshing = false;
          clearAuthCookies();
          redirectToLoginOnce();
          return Promise.reject(new Error("No refresh token"));
        }

        const { data } = await axios.post(`${API_BASE_URL}/auth/refresh`, {
          refresh_token: refreshToken,
        });

        const newToken = data?.data?.access_token || data?.access_token || data?.data?.token;
        if (!newToken || typeof newToken !== "string") {
          throw new Error("Invalid refresh response");
        }

        const isSecure = typeof window !== "undefined" && window.location.protocol === "https:";
        Cookies.set(TOKEN_KEY, newToken, { expires: COOKIE_EXPIRY_DAYS, path: "/", secure: isSecure, sameSite: "lax" });

        const nextRefreshToken = data?.data?.refresh_token || data?.refresh_token;
        if (nextRefreshToken && typeof nextRefreshToken === "string") {
          Cookies.set(REFRESH_TOKEN_KEY, nextRefreshToken, { expires: COOKIE_EXPIRY_DAYS, path: "/", secure: isSecure, sameSite: "lax" });
        }

        processQueue(null, newToken);

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
        }
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError as AxiosError, null);
        // Clear tokens
        clearAuthCookies();
        redirectToLoginOnce();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    // Handle other errors
    const responseData = error.response?.data as { code?: string; message?: string; errors?: Record<string, string[]> };
    const mainMessage = responseData?.message || error.message || "An unexpected error occurred";

    // Handle 403 ACCOUNT_INACTIVE – revoke session and redirect to login immediately
    if (error.response?.status === 403 && responseData?.code === "ACCOUNT_INACTIVE") {
      clearAuthCookies();
      toast.error(mainMessage);
      redirectToLoginOnce();
      return Promise.reject(error);
    }

    const validationErrors = responseData?.errors;
    const isLoginRequest = originalRequest.url?.includes("/login");

    // Endpoints that handle their own validation display — skip global toast
    const silentEndpoints = ["/request-leave"];
    const isSilent = silentEndpoints.some((url) => originalRequest.url?.includes(url)) || (originalRequest as any).skipGlobalToast;

    // Don't toast on 401 (handled above) or cancel, unless it's a login request
    if (!isSilent && (error.response?.status !== 401 || isLoginRequest) && !axios.isCancel(error)) {
      if (validationErrors && typeof validationErrors === "object") {
        Object.values(validationErrors).forEach((messages) => {
          messages.forEach((msg) => toast.error(msg));
        });
      } else {
        toast.error(mainMessage);
      }
    }


    return Promise.reject(error);
  }
);

export default api;
