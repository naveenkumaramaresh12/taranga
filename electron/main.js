const { app, BrowserWindow, dialog, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const net = require("net");
const http = require("http");

let mainWindow = null;

function getPreferredPort(preferred = 3456) {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", () => {
      const fallback = net.createServer();
      fallback.unref();
      fallback.on("error", reject);
      fallback.listen(0, "0.0.0.0", () => {
        const { port } = fallback.address();
        fallback.close(() => resolve(port));
      });
    });
    srv.listen(preferred, "0.0.0.0", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      http
        .get(url, (res) => {
          res.resume();
          resolve();
        })
        .on("error", () => {
          if (Date.now() - start > timeoutMs) {
            reject(new Error("Timed out waiting for Next.js server"));
          } else {
            setTimeout(check, 200);
          }
        });
    };
    check();
  });
}

function getStandaloneDir() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "standalone");
  }
  return path.join(__dirname, "..", ".next", "standalone");
}

function ensureDatabase() {
  const userDataDir = app.getPath("userData");
  fs.mkdirSync(userDataDir, { recursive: true });
  const targetDb = path.join(userDataDir, "taranga.db");

  if (!fs.existsSync(targetDb)) {
    const seedDb = app.isPackaged
      ? path.join(process.resourcesPath, "seed.db")
      : path.join(__dirname, "..", "prisma", "dev.db");

    if (fs.existsSync(seedDb)) {
      fs.copyFileSync(seedDb, targetDb);
    }
  }
  return targetDb;
}

async function startApp() {
  try {
    const port = await getPreferredPort(3456);
    const dbPath = ensureDatabase();
    const standaloneDir = getStandaloneDir();
    const serverScript = path.join(standaloneDir, "server.js");

    if (!fs.existsSync(serverScript)) {
      dialog.showErrorBox(
        "Taranga Cafe POS",
        `Server bundle not found at:\n${serverScript}`
      );
      app.quit();
      return;
    }

    process.env.NODE_ENV = "production";
    process.env.PORT = String(port);
    process.env.HOSTNAME = "0.0.0.0";

    // Use Cloud PostgreSQL from standalone .env if configured; otherwise fall back to local SQLite
    const envFile = path.join(standaloneDir, ".env");
    let configuredDbUrl = process.env.DATABASE_URL || "";
    if (!configuredDbUrl && fs.existsSync(envFile)) {
      const envContent = fs.readFileSync(envFile, "utf8");
      const match = envContent.match(/^DATABASE_URL=["']?([^"'\r\n]+)["']?/m);
      if (match && match[1]) {
        configuredDbUrl = match[1];
      }
      const directMatch = envContent.match(/^DIRECT_URL=["']?([^"'\r\n]+)["']?/m);
      if (directMatch && directMatch[1]) {
        process.env.DIRECT_URL = directMatch[1];
      }
    }

    if (
      configuredDbUrl.startsWith("postgres://") ||
      configuredDbUrl.startsWith("postgresql://")
    ) {
      process.env.DATABASE_URL = configuredDbUrl;
    } else {
      process.env.DATABASE_URL = `file:${dbPath}`;
    }

    // Run Next.js standalone server directly in Electron's main Node process
    require(serverScript);

    const appUrl = `http://127.0.0.1:${port}`;
    await waitForServer(appUrl);

    mainWindow = new BrowserWindow({
      width: 1366,
      height: 820,
      minWidth: 1024,
      minHeight: 680,
      title: "Taranga Cafe POS",
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, "preload.js"),
        nodeIntegration: false,
        contextIsolation: true,
      },
    });

    mainWindow.maximize();
    await mainWindow.loadURL(appUrl);

    // Automated Daily Backup Scheduler (checks every 60 seconds)
    let backupRunning = false;
    setInterval(async () => {
      if (backupRunning) return;
      backupRunning = true;
      try {
        const res = await fetch(`${appUrl}/api/backup`);
        if (!res.ok) return;
        const info = await res.json();
        const s = info?.settings;
        if (!s || !s.autoBackupEnabled) return;

        const now = new Date();
        const [targetHour, targetMin] = String(s.backupTime || "22:30")
          .split(":")
          .map(Number);
        const nowMinutes = now.getHours() * 60 + now.getMinutes();
        const targetMinutes = (targetHour || 22) * 60 + (targetMin || 30);

        if (nowMinutes < targetMinutes) return;

        const last = s.lastBackupAt ? new Date(s.lastBackupAt) : null;
        const ranToday =
          last &&
          last.getFullYear() === now.getFullYear() &&
          last.getMonth() === now.getMonth() &&
          last.getDate() === now.getDate();

        if (!ranToday) {
          await fetch(`${appUrl}/api/backup`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ trigger: "AUTO" }),
          });
        }
      } catch (e) {
        console.error("[AutoBackup]", e);
      } finally {
        backupRunning = false;
      }
    }, 60 * 1000);

    mainWindow.on("closed", () => {
      mainWindow = null;
    });
  } catch (err) {
    console.error("Failed to start Taranga Cafe POS:", err);
    dialog.showErrorBox("Startup Error", String(err));
    app.quit();
  }
}

app.whenReady().then(() => {
  ipcMain.handle("get-printers", async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return [];
    return mainWindow.webContents.getPrintersAsync();
  });

  ipcMain.handle("print-silent", async (_event, deviceName) => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      return { success: false, error: "Window unavailable" };
    }
    return new Promise((resolve) => {
      mainWindow.webContents.print(
        {
          silent: true,
          printBackground: true,
          deviceName: deviceName || "",
          margins: { marginType: "none" },
        },
        (success, failureReason) => {
          resolve({ success, error: failureReason });
        }
      );
    });
  });

  startApp();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
