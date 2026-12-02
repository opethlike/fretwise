/* eslint-disable @typescript-eslint/no-require-imports */
const { app, BrowserWindow, dialog, session, shell, systemPreferences } = require("electron");
const path = require("node:path");
const { startSite } = require("./static-site.cjs");

const LOCAL_PORT = 47831;
const LOCAL_ORIGIN = `http://127.0.0.1:${LOCAL_PORT}`;
let mainWindow = null;
let localServer = null;
app.setName("Fretwise");

async function startLocalServer() {
  const root = app.isPackaged ? path.join(process.resourcesPath, "site") : path.resolve(__dirname, "../out");
  localServer = await startSite(root, LOCAL_PORT);
  console.log(`Fretwise ready at ${LOCAL_ORIGIN}`);
}

function isLocalRequest(value) {
  try { return new URL(value).origin === LOCAL_ORIGIN; } catch { return false; }
}

function installPermissionPolicy() {
  session.defaultSession.setPermissionCheckHandler((_webContents, permission, requestingOrigin, details) => {
    const mediaType = details?.mediaType;
    return permission === "media" && isLocalRequest(requestingOrigin) && mediaType !== "video";
  });
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const requestUrl = details?.requestingUrl ?? webContents.getURL();
    const mediaTypes = details?.mediaTypes ?? [];
    if (permission !== "media" || !isLocalRequest(requestUrl) || mediaTypes.includes("video")) return callback(false);
    if (process.platform !== "darwin") return callback(true);
    systemPreferences.askForMediaAccess("microphone").then(callback).catch(() => callback(false));
  });
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1420,
    height: 940,
    minWidth: 820,
    minHeight: 620,
    show: process.env.FRETWISE_DESKTOP_SMOKE !== "1",
    title: "Fretwise",
    titleBarStyle: "hiddenInset",
    backgroundColor: "#0b0e13",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!isLocalRequest(url) && /^https?:/i.test(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (isLocalRequest(url)) return;
    event.preventDefault();
    if (/^https?:/i.test(url)) void shell.openExternal(url);
  });
  await mainWindow.loadURL(LOCAL_ORIGIN);
  if (process.env.FRETWISE_DESKTOP_SMOKE === "1") {
    const capabilities = await mainWindow.webContents.executeJavaScript(`({
      webAudio: typeof (window.AudioContext || window.webkitAudioContext) === "function",
      mediaRecorder: typeof window.MediaRecorder === "function",
      microphone: typeof navigator.mediaDevices?.getUserMedia === "function",
      indexedDb: typeof window.indexedDB === "object",
      localStorage: typeof window.localStorage === "object"
    })`);
    console.log(`Fretwise renderer capabilities ${JSON.stringify(capabilities)}`);
  }
  mainWindow.on("closed", () => { mainWindow = null; });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.whenReady().then(async () => {
    installPermissionPolicy();
    try {
      await startLocalServer();
      await createWindow();
    } catch (error) {
      console.error(error);
      dialog.showErrorBox("Fretwise could not start", `The private local server could not use ${LOCAL_ORIGIN}. Close any other process using port ${LOCAL_PORT}, then reopen Fretwise.`);
      app.quit();
    }
  });

  app.on("activate", () => { if (!mainWindow) void createWindow(); });
  app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
  app.on("before-quit", () => { localServer?.close(); });
}
