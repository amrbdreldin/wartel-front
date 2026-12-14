import fs from "node:fs";
import path from "node:path";

/**
 * Copy `.next/static` and `public` into `.next/standalone` so Next.js's
 * standalone server (`node .next/standalone/server.js`) serves static bundles,
 * PWA assets (`/sw.js`, `/manifest.json`), and images directly from its cwd.
 */
function copyDirectory(srcDir, destDir) {
  fs.rmSync(destDir, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(destDir), { recursive: true });
  fs.cpSync(srcDir, destDir, { recursive: true, force: true });
}

const rootDir = process.cwd();
const standaloneDir = path.join(rootDir, ".next", "standalone");
const serverFile = path.join(standaloneDir, "server.js");

if (!fs.existsSync(serverFile)) {
  console.error(
    `[prepare-standalone] Missing ${serverFile}. Ensure next.config.mjs has output: "standalone" and next build succeeded.`
  );
  process.exit(1);
}

const staticSrc = path.join(rootDir, ".next", "static");
const staticDest = path.join(standaloneDir, ".next", "static");
if (!fs.existsSync(staticSrc)) {
  console.error(`[prepare-standalone] Missing ${staticSrc}.`);
  process.exit(1);
}
copyDirectory(staticSrc, staticDest);

const publicSrc = path.join(rootDir, "public");
const publicDest = path.join(standaloneDir, "public");
if (fs.existsSync(publicSrc)) {
  copyDirectory(publicSrc, publicDest);
}

console.log("[prepare-standalone] Copied .next/static and public into .next/standalone.");
