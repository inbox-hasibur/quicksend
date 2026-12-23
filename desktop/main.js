const { app, BrowserWindow, session, shell, nativeTheme } = require("electron");
const http = require("node:http");
const https = require("node:https");
const fs = require("node:fs");
const path = require("node:path");

const REMOTE_API_ORIGIN = "https://quicksend.vercel.app";
const WWW_DIR = path.join(__dirname, "www");
const ICON_PATH = path.join(
  __dirname,
  "build",
  process.platform === "win32" ? "icon.ico" : "icon.png"
);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".map": "application/json",
};

let server = null;
let serverOrigin = null;
let mainWindow = null;

function proxyApiRequest(req, res) {
  const targetUrl = new URL(req.url, REMOTE_API_ORIGIN);
  const proxyHeaders = { ...req.headers };
  delete proxyHeaders.host;
  delete proxyHeaders.origin;
  delete proxyHeaders.referer;

  const proxyReq = https.request(
    targetUrl,
    {
      method: req.method,
      headers: proxyHeaders,
      timeout: 15000,
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res);
    }
  );

  proxyReq.on("timeout", () => {
    proxyReq.destroy(new Error("Upstream timeout"));
  });

  proxyReq.on("error", () => {
    if (!res.headersSent) {
      res.writeHead(503, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Offline - remote API unavailable" }));
    }
  });

  req.pipe(proxyReq);
}

function resolveStaticFile(urlPathname) {
  let clean = decodeURIComponent(urlPathname.split("?")[0]);
  if (clean.includes("..")) return null;
  if (clean.startsWith("/")) clean = clean.slice(1);

  const candidates = [];
  if (!clean) {
    candidates.push("index.html");
  } else if (clean.endsWith("/")) {
    candidates.push(path.join(clean, "index.html"), "index.html");
  } else if (path.extname(clean)) {
    candidates.push(clean);
  } else {
    candidates.push(path.join(clean, "index.html"), `${clean}.html`, clean, "index.html");
  }

  for (const rel of candidates) {
    const abs = path.resolve(WWW_DIR, rel);
    if (!abs.startsWith(path.resolve(WWW_DIR))) continue;
    try {
      const stat = fs.statSync(abs);
      if (stat.isFile()) return abs;
    } catch {
      // Try next candidate
    }
  }
  return null;
}

function startLocalServer() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const reqUrl = req.url || "/";
      if (reqUrl.startsWith("/api/")) {
        proxyApiRequest(req, res);
        return;
      }
      const filePath = resolveStaticFile(reqUrl);
      if (!filePath) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not Found");
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      const mime = MIME_TYPES[ext] || "application/octet-stream";
      res.writeHead(200, {
        "Content-Type": mime,
        "Cache-Control": "no-cache",
      });
      fs.createReadStream(filePath).pipe(res);
    });

    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      server = srv;
      serverOrigin = `http://127.0.0.1:${addr.port}`;
      resolve(serverOrigin);
    });
  });
}

function createWindow(origin) {
  const isDark = nativeTheme.shouldUseDarkColors;
  const win = new BrowserWindow({
    width: 1120,
    height: 780,
    minWidth: 420,
    minHeight: 600,
    title: "QuickSend",
    icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
    backgroundColor: isDark ? "#0D0F14" : "#ECEEF1",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  // Grant hardware permissions only for our bundled local origin
  const allowedPermissions = new Set([
    "media",
    "mediaKeySystem",
    "clipboard-read",
    "clipboard-sanitized-write",
    "display-capture",
    "notifications",
  ]);
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const reqOrigin = details.requestingUrl || webContents.getURL();
    if (reqOrigin.startsWith(origin) && allowedPermissions.has(permission)) {
      callback(true);
      return;
    }
    callback(false);
  });

  // Open external links in default system browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(origin)) {
      return { action: "allow" };
    }
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(origin)) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) {
        shell.openExternal(url);
      }
    }
  });

  win.loadURL(`${origin}/`);
  win.on("closed", () => {
    mainWindow = null;
  });
  return win;
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      const origin = await startLocalServer();
      mainWindow = createWindow(origin);
    } catch (err) {
      console.error("Failed to start QuickSend desktop server:", err);
      app.quit();
    }
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0 && serverOrigin) {
      mainWindow = createWindow(serverOrigin);
    }
  });

  app.on("window-all-closed", () => {
    if (server) {
      server.close();
      server = null;
    }
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}
