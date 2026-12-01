import { type NextRequest, NextResponse } from "next/server";

// ============================================================
// API Proxy Route Handler
// ============================================================
// All client requests hit /api/proxy/... — this server-side
// handler forwards them to the real API_BASE_URL which is
// NEVER exposed to the browser (no NEXT_PUBLIC_ prefix).
// ============================================================

const API_BASE_URL = process.env.API_BASE_URL;

if (!API_BASE_URL) {
  throw new Error(
    "[proxy] Missing API_BASE_URL environment variable. " +
    "Add it to your .env.local (without NEXT_PUBLIC_ prefix)."
  );
}

// Helper to check if a form-data value is a File or Blob
function isFileLike(value: any): value is { name?: string; arrayBuffer(): Promise<ArrayBuffer> } {
  return (
    value &&
    typeof value === "object" &&
    typeof value.arrayBuffer === "function"
  );
}

// HTTP methods we allow through the proxy
const ALLOWED_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
type AllowedMethod = (typeof ALLOWED_METHODS)[number];

// Headers we do NOT forward upstream (hop-by-hop / host-specific / proxy-injected)
const SKIP_REQUEST_HEADERS = new Set([
  "host",
  "connection",
  "transfer-encoding",
  "te",
  "trailers",
  "upgrade",
  "proxy-authorization",
  "proxy-authenticate",
  "content-length", // fetch recalculates this
  "accept-encoding", // let Node fetch negotiate encodings it can decompress
  "cookie",
  "origin",
  "referer",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-port",
  "x-forwarded-proto",
  "x-forwarded-server",
  "x-real-ip",
  "cf-connecting-ip",
  "cf-ipcountry",
  "cf-ray",
  "cf-visitor",
]);

// Headers we do NOT forward back to the client
const SKIP_RESPONSE_HEADERS = new Set([
  "transfer-encoding",
  "connection",
  "keep-alive",
  "content-encoding",
  "content-length",
]);

// ─── Core proxy handler ───────────────────────────────────────
async function proxyRequest(req: NextRequest, params: { path: string[] }) {
  const { path } = await Promise.resolve(params);
  const method = req.method.toUpperCase() as AllowedMethod;

  // Validate method
  if (!(ALLOWED_METHODS as readonly string[]).includes(method)) {
    return NextResponse.json({ message: "Method not allowed" }, { status: 405 });
  }

  const pathStr = path.join("/");
  // Encode each segment individually to properly handle Arabic/Unicode slugs
  // without double-encoding (Next.js decodes path params automatically)
  const encodedPathStr = path.map(segment => encodeURIComponent(segment)).join("/");

  // Build target URL, preserving query string
  const search = req.nextUrl.search; // e.g. "?page=1&per_page=10"
  const targetUrl = `${API_BASE_URL}/${encodedPathStr}${search}`;

  // Forward safe headers from client → upstream
  const forwardedHeaders = new Headers();
  req.headers.forEach((value, key) => {
    if (!SKIP_REQUEST_HEADERS.has(key.toLowerCase())) {
      forwardedHeaders.set(key, value);
    }
  });

  // Build fetch options
  const fetchOptions: RequestInit = {
    method,
    headers: forwardedHeaders,
    // Disable Next.js fetch caching for proxy (always fresh)
    cache: "no-store",
  };

  // Attach body for mutating methods (forwarding recaptcha_token intact to Laravel)
  if (method !== "GET" && method !== "DELETE") {
    const contentType = req.headers.get("content-type") ?? "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const proxiedFormData = new FormData();
      formData.forEach((value, key) => {
        if (isFileLike(value)) {
          proxiedFormData.append(key, value as any, (value as any).name || "blob");
        } else {
          proxiedFormData.append(key, value);
        }
      });
      fetchOptions.body = proxiedFormData;
      // Let fetch generate its own boundary by stripping the old content-type
      forwardedHeaders.delete("content-type");
    } else {
      const text = await req.text();
      if (text) fetchOptions.body = text;
    }
  }

  // ── Perform upstream request ──────────────────────────────
  let upstream: Response;
  try {
    upstream = await fetch(targetUrl, fetchOptions);
  } catch (err) {
    console.error("[proxy] Upstream fetch failed:", err);
    return NextResponse.json(
      { success: false, message: "Upstream API unreachable" },
      { status: 502 }
    );
  }

  // If the upstream API fails with a 5xx server error, log this
  if (upstream.status >= 500) {
    console.error(`[proxy] Upstream API returned status ${upstream.status} for ${method} ${pathStr}`, {
      status: upstream.status,
      statusText: upstream.statusText,
      targetUrl,
    });
  }

  // Forward safe response headers back to client
  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    if (!SKIP_RESPONSE_HEADERS.has(key.toLowerCase())) {
      responseHeaders.set(key, value);
    }
  });

  // Return proxied response — stream body directly to avoid buffering in memory
  return new NextResponse(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

// ─── Route exports ────────────────────────────────────────────
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, await params);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, await params);
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, await params);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, await params);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, await params);
}
