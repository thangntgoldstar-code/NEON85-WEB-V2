const { app, BrowserWindow, ipcMain, powerSaveBlocker } = require('electron');
const fs = require('fs');
const http = require('http');
const path = require('path');

// Essential stability switches for ROCKNIX / RK3566 embedded Linux
app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('disable-setuid-sandbox');
app.commandLine.appendSwitch('disable-dev-shm-usage');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling,MediaSessionService,Vulkan');

if (process.env.NEON85_SW_GL === '1') {
  app.disableHardwareAcceleration();
}

const EXIT_ON_GPU_FAIL = process.env.NEON85_EXIT_ON_GPU_FAIL === '1';
const LAUNCH_TS = Date.now();

const DIST_DIR = process.env.NEON85_DIST_DIR || path.resolve(__dirname, '..', 'dist');
const CONF_DIR = process.env.NEON85_CONF_DIR || path.join(app.getPath('userData'), 'conf');
const EXTERNAL_AUDIO_DIR = process.env.NEON85_AUDIO_DIR || '';
const STORE_FILE = path.join(CONF_DIR, 'neon85-state.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.txt': 'text/plain; charset=utf-8',
};

let storeCache = {};
try {
  fs.mkdirSync(CONF_DIR, { recursive: true });
  if (fs.existsSync(STORE_FILE)) {
    const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
    if (parsed && typeof parsed === 'object') {
      storeCache = parsed;
    }
  }
} catch {
  storeCache = {};
}

function persistStore() {
  try {
    fs.mkdirSync(CONF_DIR, { recursive: true });
    fs.writeFileSync(STORE_FILE, JSON.stringify(storeCache, null, 2), 'utf8');
  } catch {
    // ignore write errors on read-only media
  }
}

function readSysfsBattery() {
  const base = '/sys/class/power_supply';
  try {
    if (!fs.existsSync(base)) return null;
    const entries = fs.readdirSync(base);
    let bestBattery = null;
    let chargerOnline = false;

    for (const entry of entries) {
      const dir = path.join(base, entry);
      const typeFile = path.join(dir, 'type');
      const onlineFile = path.join(dir, 'online');
      const capFile = path.join(dir, 'capacity');
      const statusFile = path.join(dir, 'status');

      let ptype = '';
      try {
        if (fs.existsSync(typeFile)) ptype = fs.readFileSync(typeFile, 'utf8').trim().toLowerCase();
      } catch {}

      if (ptype === 'usb' || ptype === 'mains' || /ac|usb|charger|vbus/i.test(entry)) {
        try {
          if (fs.existsSync(onlineFile) && fs.readFileSync(onlineFile, 'utf8').trim() === '1') {
            chargerOnline = true;
          }
        } catch {}
      }

      if (fs.existsSync(capFile)) {
        try {
          const cap = Number.parseInt(fs.readFileSync(capFile, 'utf8').trim(), 10);
          if (!Number.isNaN(cap)) {
            let status = '';
            if (fs.existsSync(statusFile)) {
              status = fs.readFileSync(statusFile, 'utf8').trim().toLowerCase();
            }
            bestBattery = {
              level: Math.max(0, Math.min(100, cap)),
              charging: status === 'charging' || status === 'full',
              supported: true,
            };
            if (ptype === 'battery' || /bat|rk817|cw2015|axp/i.test(entry)) {
              break;
            }
          }
        } catch {}
      }
    }

    if (bestBattery) {
      if (chargerOnline && !bestBattery.charging && bestBattery.level < 100) {
        bestBattery.charging = true;
      }
      return bestBattery;
    }
  } catch {
    // ignore sysfs errors
  }
  return null;
}

function resolveStaticFile(reqPath) {
  let cleanPath = decodeURIComponent((reqPath || '/').split('?')[0]);
  if (cleanPath === '/' || cleanPath === '') cleanPath = '/index.html';
  const relPath = path.normalize(cleanPath).replace(/^(\.\.(\/|\\|$))+/, '').replace(/^\/+/, '');

  // Priority 1: External user-customizable audio folder (neon85/audio/*)
  if (EXTERNAL_AUDIO_DIR && relPath.startsWith('audio/')) {
    const extSub = relPath.slice('audio/'.length);
    const candidate = path.join(EXTERNAL_AUDIO_DIR, extSub);
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }

  // Priority 2: Bundled dist/ directory
  const distCandidate = path.join(DIST_DIR, relPath);
  if (fs.existsSync(distCandidate) && fs.statSync(distCandidate).isFile()) {
    return distCandidate;
  }

  // SPA fallback only for non-asset routes
  if (!path.extname(relPath)) {
    const indexHtml = path.join(DIST_DIR, 'index.html');
    if (fs.existsSync(indexHtml)) return indexHtml;
  }

  return null;
}

function startLocalServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const filePath = resolveStaticFile(req.url);
      if (!filePath) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const mime = MIME_TYPES[ext] || 'application/octet-stream';
      const stat = fs.statSync(filePath);

      if (req.method === 'HEAD') {
        res.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': stat.size,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-cache',
        });
        res.end();
        return;
      }

      const range = req.headers.range;
      if (range) {
        const match = /bytes=(\d*)-(\d*)/.exec(range);
        const start = match && match[1] ? Number.parseInt(match[1], 10) : 0;
        const end = match && match[2] ? Math.min(stat.size - 1, Number.parseInt(match[2], 10)) : stat.size - 1;
        if (start <= end && start < stat.size) {
          res.writeHead(206, {
            'Content-Type': mime,
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': end - start + 1,
          });
          fs.createReadStream(filePath, { start, end }).pipe(res);
          return;
        }
      }

      res.writeHead(200, {
        'Content-Type': mime,
        'Content-Length': stat.size,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-cache',
      });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', () => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        resolve({ server, port: addr.port });
      });
    });

    server.listen(48585, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });

    server.on('clientError', (err, socket) => {
      if (err && socket && !socket.destroyed) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
    });
  });
}

let mainWindow = null;
let localServer = null;
let sleepBlockerId = null;

ipcMain.on('x55:load-store', (event) => {
  event.returnValue = storeCache;
});

ipcMain.on('x55:save-store-key', (_event, payload) => {
  if (!payload || typeof payload.key !== 'string') return;
  storeCache[payload.key] = String(payload.value ?? '');
  persistStore();
});

ipcMain.handle('x55:get-battery', () => {
  return readSysfsBattery();
});

ipcMain.on('x55:quit', () => {
  app.quit();
});

app.whenReady().then(async () => {
  try {
    sleepBlockerId = powerSaveBlocker.start('prevent-display-sleep');
  } catch {
    // ignore
  }

  const started = await startLocalServer();
  localServer = started.server;

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    fullscreen: true,
    kiosk: true,
    frame: false,
    autoHideMenuBar: true,
    backgroundColor: '#03071c',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  app.on('child-process-gone', (_e, details) => {
    console.error('[NEON85] Child process gone:', JSON.stringify(details));
    if (
      EXIT_ON_GPU_FAIL &&
      details &&
      details.type === 'GPU' &&
      Date.now() - LAUNCH_TS < 15000
    ) {
      console.error('[NEON85] GPU process failed during startup; exiting with code 42 for next backend...');
      app.exit(42);
    }
  });

  mainWindow.webContents.on('render-process-gone', (_e, details) => {
    console.error('[NEON85] Renderer process gone:', details);
    app.exit(1);
  });

  await mainWindow.loadURL(`http://127.0.0.1:${started.port}/`);

  setTimeout(async () => {
    try {
      const gpuStatus = app.getGPUFeatureStatus();
      const gpuInfo = await app.getGPUInfo('basic').catch(() => null);
      console.log('[NEON85] GPU Feature Status:', JSON.stringify(gpuStatus));
      if (gpuInfo && gpuInfo.gpuDevice) {
        console.log('[NEON85] GPU Devices:', JSON.stringify(gpuInfo.gpuDevice));
      }
      if (
        EXIT_ON_GPU_FAIL &&
        gpuStatus &&
        gpuStatus.gpu_compositing === 'disabled_software'
      ) {
        console.error('[NEON85] GPU compositing fell back to software; exiting with code 42 for next backend...');
        app.exit(42);
      }
    } catch {
      // ignore diagnostics error
    }
  }, 1800);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
});

app.on('window-all-closed', () => {
  if (sleepBlockerId !== null && powerSaveBlocker.isStarted(sleepBlockerId)) {
    try {
      powerSaveBlocker.stop(sleepBlockerId);
    } catch {}
  }
  if (localServer) {
    try {
      localServer.close();
    } catch {}
  }
  app.quit();
});
