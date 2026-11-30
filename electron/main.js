const { app, BrowserWindow, shell, ipcMain } = require('electron');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

let mainWindow = null;
let serverProcess = null;

const APP_URL = 'http://localhost:8081';
const ICON_PATH = path.join(__dirname, '../assets/brand/app-icon.ico');

// Ensure only one single instance of Bíblia Go runs at a time (like Discord)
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
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 920,
    minHeight: 640,
    title: 'Bíblia Sagrada Católica — Bíblia Go',
    icon: ICON_PATH,
    backgroundColor: '#3B0A11',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      spellcheck: false,
    },
  });

  // Display sleek splash state inside the window while connecting
  const loadingHtml = `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="utf-8">
      <title>Bíblia Sagrada Católica</title>
      <style>
        body {
          margin: 0;
          height: 100vh;
          background: #3B0A11;
          color: #FAF5EB;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          user-select: none;
        }
        .cross {
          font-size: 54px;
          color: #D4AF37;
          margin-bottom: 16px;
          animation: pulse 2s infinite ease-in-out;
        }
        .title {
          font-size: 24px;
          font-weight: 700;
          letter-spacing: -0.5px;
          margin-bottom: 6px;
        }
        .sub {
          font-size: 13px;
          color: #D4AF37;
          letter-spacing: 2px;
          text-transform: uppercase;
          margin-bottom: 24px;
        }
        .spinner {
          width: 24px;
          height: 24px;
          border: 2.5px solid rgba(212, 175, 55, 0.2);
          border-top-color: #D4AF37;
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
      <div class="cross">☧</div>
      <div class="title">Bíblia Sagrada</div>
      <div class="sub">Verbum Dei • Offline First</div>
      <div class="spinner"></div>
    </body>
    </html>
  `;

  mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(loadingHtml)}`);
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Open external links in system browser instead of Electron window
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http:') || url.startsWith('https:')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  // Check if server is already running
  let isReady = await checkServerReady(APP_URL, 2, 500);

  if (!isReady) {
    startMetroServer();
    isReady = await checkServerReady(APP_URL, 30, 1000);
  }

  if (isReady && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.loadURL(APP_URL);
  } else if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(
      '<h2 style="color:white;text-align:center;margin-top:20%;">Não foi possível conectar ao servidor local. Reinicie o aplicativo.</h2>'
    )}`);
  }
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    if (serverProcess) {
      try {
        serverProcess.kill();
      } catch (e) {}
    }
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    initApp();
  }
});
