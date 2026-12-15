import createNextIntlPlugin from "next-intl/plugin";

// إعدادات البيئة لتجاهل الفحوصات الثقيلة أثناء البناء
process.env.ESLINT_NO_DEV_ERRORS = "true";
process.env.NEXT_DISABLE_ESLINT = "true";
process.env.NEXT_IGNORE_TYPE_CHECK = "true";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig = {
  // Enable React strict mode
  reactStrictMode: true,
  output: "standalone",
  serverExternalPackages: ["@huggingface/transformers", "onnxruntime-node"],

  // Skip heavy checks during build to conserve server RAM
  typescript: {
    ignoreBuildErrors: true,
  },

  // Disable production source maps to save memory
  productionBrowserSourceMaps: false,

  // Memory & CPU optimizations for resource-constrained build environments
  experimental: {
    webpackMemoryOptimizations: true,
    cpus: 1,
  },

  webpack: (config, { dev }) => {
    // Disable Webpack persistent cache during production build to prevent memory bloat and OOM
    if (!dev) {
      config.cache = false;
    }
    return config;
  },

  // Ensure service workers and web app manifest are never served stale from browser or CDN caches
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, must-revalidate",
          },
          {
            key: "CDN-Cache-Control",
            value: "public, max-age=300",
          },
          {
            key: "Cloudflare-CDN-Cache-Control",
            value: "public, max-age=300",
          },
          {
            key: "Service-Worker-Allowed",
            value: "/",
          },
        ],
      },
      {
        source: "/firebase-messaging-sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, must-revalidate",
          },
          {
            key: "CDN-Cache-Control",
            value: "public, max-age=300",
          },
          {
            key: "Cloudflare-CDN-Cache-Control",
            value: "public, max-age=300",
          },
        ],
      },
      {
        source: "/manifest.json",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=3600, s-maxage=86400",
          },
        ],
      },
    ];
  },

  // Image optimization
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },

  // Strip console logs in production
  compiler: {
    removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error", "warn"] } : false,
  },
};

// التصدير النظيف والمعدل للعمل مع كوليفاي
export default withNextIntl(nextConfig);