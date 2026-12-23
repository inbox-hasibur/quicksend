#!/usr/bin/env node
/**
 * Builds a self-contained static offline export of QuickSend in `build/offline-web/`
 * WITHOUT modifying any source files or locked API routes in the repository.
 *
 * All HTML, JS, CSS, fonts, and images are emitted to `build/offline-web/` so they
 * can be bundled inside the Android APK, Windows/macOS/Linux Electron app, and iOS app.
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const STAGING_DIR = path.join(ROOT, ".offline-build-staging");
const OUTPUT_DIR = path.join(ROOT, "build", "offline-web");

function rmrf(target) {
  if (fs.existsSync(target)) {
    fs.rmSync(target, { recursive: true, force: true });
  }
}

function copyFiltered(src, dest, skipFn) {
  const stat = fs.statSync(src);
  if (skipFn && skipFn(src)) {
    return;
  }
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyFiltered(path.join(src, entry), path.join(dest, entry), skipFn);
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function main() {
  console.log("[offline-web] Preparing staging directory...");
  rmrf(STAGING_DIR);
  rmrf(OUTPUT_DIR);
  fs.mkdirSync(STAGING_DIR, { recursive: true });

  // Copy core config files
  for (const file of ["package.json", "tsconfig.json", "postcss.config.mjs", "eslint.config.mjs"]) {
    const src = path.join(ROOT, file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(STAGING_DIR, file));
    }
  }

  // Copy public/ excluding any downloaded binaries
  const publicSrc = path.join(ROOT, "public");
  if (fs.existsSync(publicSrc)) {
    copyFiltered(publicSrc, path.join(STAGING_DIR, "public"), (p) =>
      p.includes(`${path.sep}downloads`)
    );
  }

  // Copy src/ excluding API routes (proxied to live server when online) and unit tests
  const apiDir = path.join(ROOT, "src", "app", "api");
  copyFiltered(path.join(ROOT, "src"), path.join(STAGING_DIR, "src"), (p) => {
    if (p === apiDir || p.startsWith(apiDir + path.sep)) return true;
    if (p.includes(`${path.sep}__tests__`)) return true;
    return false;
  });

  // Ensure manifest.ts exports statically in export mode
  const manifestPath = path.join(STAGING_DIR, "src", "app", "manifest.ts");
  if (fs.existsSync(manifestPath)) {
    const content = fs.readFileSync(manifestPath, "utf8");
    if (!content.includes('export const dynamic')) {
      fs.writeFileSync(
        manifestPath,
        `export const dynamic = "force-static";\n\n${content}`,
        "utf8"
      );
    }
  }

  // Write static-export next.config.ts strictly inside staging
  const staticNextConfig = `import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
`;
  fs.writeFileSync(path.join(STAGING_DIR, "next.config.ts"), staticNextConfig, "utf8");

  // Symlink node_modules from repo root to avoid re-installing
  const rootModules = path.join(ROOT, "node_modules");
  if (!fs.existsSync(rootModules)) {
    throw new Error("node_modules not found. Run `npm install` first.");
  }
  const symlinkType = process.platform === "win32" ? "junction" : "dir";
  fs.symlinkSync(rootModules, path.join(STAGING_DIR, "node_modules"), symlinkType);

  console.log("[offline-web] Running static Next.js build...");
  const nextBin = path.join(
    rootModules,
    ".bin",
    process.platform === "win32" ? "next.cmd" : "next"
  );
  execFileSync(nextBin, ["build"], {
    cwd: STAGING_DIR,
    stdio: "inherit",
    shell: process.platform === "win32",
    env: {
      ...process.env,
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });

  const exportDir = path.join(STAGING_DIR, "out");
  if (!fs.existsSync(path.join(exportDir, "index.html"))) {
    throw new Error("Static export failed: out/index.html missing.");
  }

  fs.mkdirSync(path.dirname(OUTPUT_DIR), { recursive: true });
  copyFiltered(exportDir, OUTPUT_DIR);
  rmrf(STAGING_DIR);

  const indexSize = fs.statSync(path.join(OUTPUT_DIR, "index.html")).size;
  console.log(`[offline-web] Success! Exported to build/offline-web/ (index.html: ${indexSize} bytes)`);
}

try {
  main();
} catch (err) {
  rmrf(STAGING_DIR);
  console.error("[offline-web] Failed:", err);
  process.exit(1);
}
