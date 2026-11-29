// Self-cleaning, network-only PWA service worker for Wartel Academy.
// Never caches HTML, RSC payloads, CSS, JS, or API responses to prevent
// post-deployment build hash mismatches on installed mobile PWAs.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      let hadLegacyCaches = false;
      // Purge all legacy Workbox caches (pages, pages-rsc, workbox-precache, static-style-assets, etc.)
      if ("caches" in self) {
        const cacheNames = await caches.keys();
        hadLegacyCaches = cacheNames.length > 0;
        await Promise.all(cacheNames.map((name) => caches.delete(name)));
      }
      await self.clients.claim();

      // If upgrading from a legacy cached SW, navigate open windows once so stale unstyled HTML reloads cleanly
      if (hadLegacyCaches) {
        const clients = await self.clients.matchAll({
          type: "window",
          includeUncontrolled: true,
        });
        await Promise.all(
          clients.map((client) =>
            "navigate" in client && client.url
              ? client.navigate(client.url).catch(() => {})
              : Promise.resolve()
          )
        );
      }
    })()
  );
});

const OFFLINE_HTML = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>أكاديمية ورتل - لا يوجد اتصال بالإنترنت</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, "Segoe UI", Tahoma, Arial, sans-serif;
      background: #fafbfc;
      color: #1a1d23;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      text-align: center;
    }
    .card {
      max-width: 400px;
      width: 100%;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 20px;
      padding: 32px 24px;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.06);
    }
    h1 { font-size: 20px; margin-bottom: 12px; color: #008f8f; }
    p { font-size: 14px; line-height: 1.7; color: #64748b; margin-bottom: 24px; }
    button {
      background: #008f8f;
      color: #ffffff;
      border: none;
      border-radius: 12px;
      padding: 12px 24px;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
      width: 100%;
    }
  </style>
</head>
<body>
  <div class="card">
    <h1>تعذر الاتصال بالإنترنت</h1>
    <p>يرجى التحقق من اتصالك بالإنترنت ثم إعادة المحاولة لفتح منصة ورتل.</p>
    <button type="button" onclick="window.location.reload()">إعادة المحاولة</button>
  </div>
</body>
</html>`;

self.addEventListener("fetch", (event) => {
  // Only handle full-page document navigations; let CSS, JS, fonts, images, RSC, and API go straight to the network.
  if (event.request.mode !== "navigate" || event.request.method !== "GET") {
    return;
  }

  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(OFFLINE_HTML, {
          status: 503,
          statusText: "Service Unavailable",
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
          },
        })
    )
  );
});
