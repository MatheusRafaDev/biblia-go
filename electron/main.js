const { app, BrowserWindow, shell, ipcMain, Notification, nativeTheme, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { spawn } = require('child_process');

let mainWindow = null;
let serverProcess = null;
let staticServer = null;
let dailyReminderTimer = null;
let dailyReminderConfig = null;
let lastReminderFiredDate = null;

// Set Windows AppUserModelId so Windows 10/11 displays native system notifications with Bíblia Go identity
if (process.platform === 'win32') {
  app.setAppUserModelId('com.bibliago.desktop');
}

const DEV_APP_URL = 'http://localhost:8081';
const STATIC_PORT = 41827;

function resolveExistingPath(candidates) {
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0];
}

const DIST_DIR = resolveExistingPath([
  process.resourcesPath ? path.join(process.resourcesPath, 'dist') : null,
  path.join(__dirname, '../dist'),
]);

const ICON_PATH = resolveExistingPath([
  process.resourcesPath ? path.join(process.resourcesPath, 'app-icon.ico') : null,
  path.join(__dirname, '../assets/brand/app-icon.ico'),
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.cjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
};

function showNativeSystemNotification({ title, body }) {
  if (!Notification.isSupported()) {
    return { ok: false, reason: 'unsupported' };
  }

  const notification = new Notification({
    title: String(title || 'Bíblia Go — Edição Sagrada'),
    body: String(body || 'Hora da sua leitura diária da Palavra.'),
    icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
    silent: false,
  });

  notification.on('click', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  notification.show();
  return { ok: true };
}

function stopDailyReminderTimer() {
  if (dailyReminderTimer) {
    clearInterval(dailyReminderTimer);
    dailyReminderTimer = null;
  }
  dailyReminderConfig = null;
}

function startDailyReminderTimer(config) {
  stopDailyReminderTimer();
  dailyReminderConfig = {
    hour: Number(config.hour) || 8,
    minute: Number(config.minute) || 0,
    title: String(config.title || 'Bíblia Go — Hora da Leitura'),
    body: String(config.body || 'Mantenha sua constância diária na Palavra!'),
  };

  const checkAndFire = () => {
    if (!dailyReminderConfig) return;
    const now = new Date();
    const dateKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
    if (
      now.getHours() === dailyReminderConfig.hour &&
      now.getMinutes() === dailyReminderConfig.minute &&
      lastReminderFiredDate !== dateKey
    ) {
      lastReminderFiredDate = dateKey;
      showNativeSystemNotification({
        title: dailyReminderConfig.title,
        body: dailyReminderConfig.body,
      });
    }
  };

  dailyReminderTimer = setInterval(checkAndFire, 30 * 1000);
}

ipcMain.handle('notifications:show', (_event, payload) => {
  return showNativeSystemNotification(payload || {});
});

ipcMain.handle('notifications:schedule-daily', (_event, payload) => {
  if (!payload || payload.enabled === false) {
    stopDailyReminderTimer();
    return { ok: true, scheduled: false };
  }
  startDailyReminderTimer(payload);
  return { ok: true, scheduled: true };
});

ipcMain.handle('notifications:cancel-daily', () => {
  stopDailyReminderTimer();
  return { ok: true };
});

ipcMain.handle('theme:set-source', (_event, source) => {
  if (source === 'dark' || source === 'light' || source === 'system') {
    nativeTheme.themeSource = source;
    if (mainWindow && !mainWindow.isDestroyed()) {
      const useDarkBg =
        source === 'dark' || (source === 'system' && nativeTheme.shouldUseDarkColors);
      mainWindow.setBackgroundColor(useDarkBg ? '#131211' : '#FAF7F0');
    }
    return { ok: true, source };
  }
  return { ok: false };
});

// Ensure only one single instance of Bíblia Go runs at a time
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(initApp);
}

function startStaticProductionServer(distDir) {
  return new Promise((resolve, reject) => {
    const resolvedRoot = path.resolve(distDir);
    const server = http.createServer((req, res) => {
      let cleanUrl = (req.url || '/').split('?')[0];
      try {
        cleanUrl = decodeURIComponent(cleanUrl);
      } catch {}

      const requested = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
      let filePath = path.resolve(resolvedRoot, requested);

      // Prevent path traversal (including sibling-prefix bypass) outside dist/
      const relativePath = path.relative(resolvedRoot, filePath);
      if (
        relativePath === '..' ||
        relativePath.startsWith(`..${path.sep}`) ||
        path.isAbsolute(relativePath)
      ) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(resolvedRoot, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        // Required by expo-sqlite (wa-sqlite / SharedArrayBuffer / OPFS) on Chromium/Electron
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'credentialless',
        'Cross-Origin-Resource-Policy': 'same-origin',
      });
      fs.createReadStream(filePath).pipe(res);
    });

    const onListen = () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        resolve({ server, url: `http://127.0.0.1:${addr.port}` });
      } else {
        reject(new Error('Não foi possível iniciar servidor estático local'));
      }
    };

    // Bind to a stable localhost port so OPFS/SQLite/localStorage persist across restarts
    server.once('error', (err) => {
      if (err && err.code === 'EADDRINUSE') {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', onListen);
      } else {
        reject(err);
      }
    });

    server.listen(STATIC_PORT, '127.0.0.1', onListen);
  });
}

function checkServerReady(url, maxAttempts = 30, interval = 1000) {
  return new Promise((resolve) => {
    let attempts = 0;

    const tryConnect = () => {
      attempts++;
      const req = http.get(url, (res) => {
        if (res.statusCode === 200 || res.statusCode === 302) {
          resolve(true);
        } else if (attempts < maxAttempts) {
          setTimeout(tryConnect, interval);
        } else {
          resolve(false);
        }
      });

      req.on('error', () => {
        if (attempts < maxAttempts) {
          setTimeout(tryConnect, interval);
        } else {
          resolve(false);
        }
      });

      req.setTimeout(1500, () => {
        req.destroy();
        if (attempts < maxAttempts) {
          setTimeout(tryConnect, interval);
        } else {
          resolve(false);
        }
      });
    };

    tryConnect();
  });
}

function startMetroServer() {
  const isWindows = process.platform === 'win32';
  const npmCmd = isWindows ? 'npm.cmd' : 'npm';

  serverProcess = spawn(npmCmd, ['start'], {
    cwd: path.join(__dirname, '..'),
    shell: true,
    stdio: 'ignore',
    detached: false,
  });

  serverProcess.on('error', (err) => {
    console.error('Erro ao iniciar servidor Metro em segundo plano:', err);
  });
}

async function initApp() {
  // iPhone 15 / 16 logical viewport (393x852), clamped to fit comfortably above the Windows taskbar
  const workArea = screen.getPrimaryDisplay().workAreaSize;
  const iphoneWidth = 393;
  const iphoneHeight = Math.min(852, Math.max(640, workArea.height - 56));

  mainWindow = new BrowserWindow({
    width: iphoneWidth,
    height: iphoneHeight,
    useContentSize: true,
    minWidth: 360,
    maxWidth: 460,
    minHeight: 620,
    maximizable: false,
    center: true,
    title: 'Bíblia Go — Edição Sagrada',
    icon: ICON_PATH,
    backgroundColor: '#131211',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      spellcheck: false,
    },
  });

  // Edição Sagrada v2.0 Vigília splash state while connecting
  const loadingHtml = `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="utf-8">
      <title>Bíblia Go — Edição Sagrada</title>
      <style>
        body {
          margin: 0;
          height: 100vh;
          background: #131211;
          color: #FAF7F0;
          font-family: Georgia, "Times New Roman", serif;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          user-select: none;
        }
        .glyph {
          font-size: 30px;
          color: #D9B554;
          letter-spacing: 8px;
          margin-bottom: 14px;
          animation: pulse 2s infinite ease-in-out;
        }
        .title {
          font-size: 28px;
          font-weight: 500;
          letter-spacing: -0.4px;
          margin-bottom: 6px;
        }
        .sub {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          font-size: 12px;
          color: #968D80;
          letter-spacing: 2.2px;
          text-transform: uppercase;
          margin-bottom: 26px;
        }
        .spinner {
          width: 24px;
          height: 24px;
          border: 2.5px solid rgba(217, 181, 84, 0.22);
          border-top-color: #D9B554;
          border-radius: 50%;
          animation: spin 0.9s linear infinite;
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 0.85; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.04); }
        }
      </style>
    </head>
    <body>
      <div class="glyph">✦ ✟ ✦</div>
      <div class="title">Bíblia Go</div>
      <div class="sub">Edição Sagrada • Offline First</div>
      <div class="spinner"></div>
    </body>
    </html>
  `;

  mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(loadingHtml)}`);
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Support mouse side Back/Forward buttons on Windows
  mainWindow.on('app-command', (_event, cmd) => {
    if (cmd === 'browser-backward' && mainWindow.webContents.canGoBack()) {
      mainWindow.webContents.goBack();
    } else if (cmd === 'browser-forward' && mainWindow.webContents.canGoForward()) {
      mainWindow.webContents.goForward();
    }
  });

  // Open external links in system browser instead of Electron window
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http:') || url.startsWith('https:')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  // Prefer static production bundle (`dist/index.html`) when available
  const staticIndexPath = path.join(DIST_DIR, 'index.html');
  if (!process.env.BIBLIA_GO_DEV && fs.existsSync(staticIndexPath)) {
    try {
      const started = await startStaticProductionServer(DIST_DIR);
      staticServer = started.server;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.loadURL(started.url);
      }
      return;
    } catch (err) {
      console.warn('Falha ao servir bundle estático dist/, usando servidor local:', err);
    }
  }

  // Fallback to local Metro dev server
  let isReady = await checkServerReady(DEV_APP_URL, 2, 500);

  if (!isReady) {
    startMetroServer();
    isReady = await checkServerReady(DEV_APP_URL, 30, 1000);
  }

  if (isReady && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.loadURL(DEV_APP_URL);
  } else if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.loadURL(
      `data:text/html;charset=utf-8,${encodeURIComponent(
        '<h2 style="color:#FAF7F0;background:#131211;height:100vh;margin:0;display:flex;align-items:center;justify-content:center;font-family:sans-serif;">Não foi possível conectar ao servidor local. Reinicie o aplicativo.</h2>'
      )}`
    );
  }
}

app.on('window-all-closed', () => {
  stopDailyReminderTimer();
  if (staticServer) {
    try {
      staticServer.close();
    } catch {}
    staticServer = null;
  }
  if (process.platform !== 'darwin') {
    if (serverProcess) {
      const proc = serverProcess;
      serverProcess = null;
      try {
        if (process.platform === 'win32' && proc.pid) {
          spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F'], {
            stdio: 'ignore',
            windowsHide: true,
            detached: true,
          }).unref();
        } else {
          proc.kill();
        }
      } catch {}
    }
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    initApp();
  }
});
