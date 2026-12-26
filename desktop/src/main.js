// The desktop app: runs the scoreboard server inside this program and shows the admin pages in a window.
// Phones, OBS and browsers connect to it exactly as they do to the server started from the command line.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { BrowserWindow, Menu, app, clipboard, dialog, ipcMain, powerSaveBlocker, session, shell } from 'electron';
import { openSettings } from './settings.js';
import { isFree, nextFree } from './ports.js';
import { translator } from './texts.js';

const REPO = 'https://github.com/Tareg-Nwesri/scoreboard';
const DEFAULT_PORT = 3000;
const root = app.getAppPath();
const dataDir = path.join(app.getPath('userData'), 'data');
const settings = openSettings(app.getPath('userData'));
const token = crypto.randomBytes(32).toString('base64url');

let win = null;
let base = '';
let scoreboard = null; // what startScoreboard() returned
let server = {}; // the server's modules, loaded after the environment is set
let t = translator(settings.get('lang'));

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.on('window-all-closed', () => app.quit());
  app.on('will-quit', () => scoreboard?.stop().catch(() => {}));
  app.whenReady().then(start).catch((e) => {
    dialog.showErrorBox(t('failed'), String(e?.stack ?? e));
    app.exit(1);
  });
}

async function start() {
  const port = await choosePort();
  if (!port) return app.quit();
  if (!settings.get('secret')) settings.set({ secret: crypto.randomBytes(48).toString('base64url') });
  settings.set({ port });

  // The server reads its settings from the environment when it is first imported.
  Object.assign(process.env, {
    NODE_ENV: 'production',
    HOST: '0.0.0.0',
    PORT: String(port),
    PUBLIC_URL: 'auto',
    LAN_ADDRESS: settings.get('lanAddress') ?? '',
    TRUST_PROXY: '0',
    DB_CLIENT: 'better-sqlite3',
    DB_FILE: path.join(dataDir, 'scoreboard.db'),
    UPLOAD_DIR: path.join(dataDir, 'uploads'),
    WEB_DIST: path.join(root, 'web'),
    SESSION_SECRET: settings.get('secret'),
    ADMIN_USERNAME: 'admin',
    ADMIN_PASSWORD: '',
    DESKTOP_TOKEN: token,
    // Optional extras (backup copy, Cloudflare mirror) can go in this file.
    DOTENV_CONFIG_PATH: path.join(app.getPath('userData'), 'scoreboard.env'),
    DOTENV_CONFIG_QUIET: 'true',
  });
  const [{ config }, net, { startScoreboard }, backups] = await Promise.all([
    import('../server/src/config.js'),
    import('../server/src/net.js'),
    import('../server/src/start.js'),
    import('../server/src/db/backupFiles.js'),
  ]);
  server = { config, ...net, ...backups };

  // A new version may change the database, so keep a copy from before.
  if (settings.get('version') !== app.getVersion() && fs.existsSync(config.DB_FILE)) await server.backup();
  scoreboard = await startScoreboard();
  settings.set({ version: app.getVersion() });

  base = `http://localhost:${port}`;
  powerSaveBlocker.start('prevent-app-suspension');
  await signIn();
  setInterval(() => signIn().catch(() => {}), 6 * 3600 * 1000); // a sign-in lasts 12 hours
  openWindow();
}

// Keeps the same port every time, because OBS links contain it.
async function choosePort() {
  const saved = settings.get('port');
  if (!saved) return nextFree(DEFAULT_PORT);
  while (!(await isFree(saved))) {
    const next = await nextFree(saved + 1);
    const choice = dialog.showMessageBoxSync({
      type: 'warning', message: t('portTitle', { port: saved }), detail: t('portBody', { next }),
      buttons: [t('retry'), t('usePort', { next }), t('quit')], defaultId: 0, cancelId: 2, noLink: true,
    });
    if (choice === 1) return next;
    if (choice === 2) return null;
  }
  return saved;
}

// Signs this window in without a password. The cookie stays in the app's own browser storage.
async function signIn() {
  const res = await session.defaultSession.fetch(`${base}/api/auth/desktop`, { method: 'POST', headers: { 'x-desktop-token': token }, credentials: 'include' });
  if (!res.ok) throw new Error(`Sign-in failed (${res.status})`);
}

const isOurs = (url) => URL.canParse(url) && new URL(url).origin === base;
const openOutside = (url) => {
  if (/^https?:\/\//.test(url)) shell.openExternal(url);
};

function openWindow() {
  session.defaultSession.setPermissionRequestHandler((_wc, permission, done) => done(['clipboard-sanitized-write', 'fullscreen'].includes(permission)));
  const webPreferences = { preload: path.join(root, 'src/preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false };
  win = new BrowserWindow({ width: 1360, height: 860, minWidth: 420, minHeight: 500, backgroundColor: '#f4f5f7', webPreferences });
  win.maximize();

  // Our own pages may open in a second window; everything else goes to the normal browser.
  app.on('web-contents-created', (_e, contents) => guard(contents));
  guard(win.webContents);

  // Signing out would leave a password page for a password nobody was told, so sign straight back in.
  const onNavigate = (_e, url) => {
    if (new URL(url).pathname.startsWith('/admin/login')) signIn().then(() => win?.loadURL(`${base}/admin`)).catch((e) => dialog.showErrorBox(t('failed'), String(e)));
  };
  win.webContents.on('did-navigate', onNavigate);
  win.webContents.on('did-navigate-in-page', onNavigate);

  ipcMain.on('lang', (e, lang) => {
    if (e.sender !== win?.webContents || !['ar', 'en'].includes(lang)) return;
    if (lang !== settings.get('lang')) settings.set({ lang });
    t = translator(lang);
    buildMenu();
  });
  win.on('focus', buildMenu); // the network may have changed
  win.on('close', (e) => {
    const n = otherDevices();
    if (!n) return;
    const choice = dialog.showMessageBoxSync(win, {
      type: 'warning', message: t('closeTitle'), detail: t('closeBody', { n }), buttons: [t('cancel'), t('closeYes')], defaultId: 0, cancelId: 0, noLink: true,
    });
    if (choice !== 1) e.preventDefault();
  });
  win.on('closed', () => {
    win = null;
    app.quit(); // also closes any second window
  });
  buildMenu();
  win.loadURL(`${base}/admin`);
}

function guard(contents) {
  contents.setWindowOpenHandler(({ url }) => {
    if (isOurs(url)) return { action: 'allow' };
    openOutside(url);
    return { action: 'deny' };
  });
  contents.on('will-navigate', (e) => {
    if (isOurs(e.url)) return;
    e.preventDefault();
    openOutside(e.url);
  });
}

// Phones, OBS and browsers that are connected now; this app's own windows don't count.
const otherDevices = () =>
  [...scoreboard.io.of('/').sockets.values()].filter((s) => !String(s.handshake.headers['user-agent']).includes('Electron/')).length;

function buildMenu() {
  if (!win) return;
  const addresses = server.lanAddresses();
  const current = new URL(server.publicUrl()).hostname;
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: t('file'),
      submenu: [
        { label: t('openBrowser'), click: () => openOutside(`${base}/admin`) },
        { label: t('backup'), click: backupNow },
        { label: t('dataFolder'), click: () => shell.openPath(dataDir) },
        { type: 'separator' },
        { label: t('quit'), click: () => win?.close() },
      ],
    },
    {
      label: t('phones'),
      submenu: addresses.length ? [
        ...addresses.map((a) => ({
          label: `${a.address}  (${a.name})`, type: 'radio', checked: a.address === current,
          click: () => {
            settings.set({ lanAddress: a.address });
            server.config.LAN_ADDRESS = a.address;
            buildMenu();
          },
        })),
        { type: 'separator' },
        { label: t('copyAddress'), click: () => clipboard.writeText(server.publicUrl()) },
      ] : [{ label: t('noNetwork'), enabled: false }],
    },
    {
      label: t('view'),
      submenu: [
        { label: t('back'), accelerator: 'Alt+Left', click: () => win?.webContents.navigationHistory.goBack() },
        { label: t('reload'), role: 'reload' },
        { type: 'separator' },
        { label: t('zoomIn'), role: 'zoomIn' }, { label: t('zoomOut'), role: 'zoomOut' }, { label: t('zoomReset'), role: 'resetZoom' },
        { label: t('fullscreen'), role: 'togglefullscreen' },
      ],
    },
    {
      label: t('help'),
      submenu: [
        { label: t('guide'), click: () => openOutside(`${REPO}#readme`) },
        { label: t('latest'), click: () => openOutside(`${REPO}/releases/latest`) },
        { type: 'separator' },
        { label: t('version', { v: app.getVersion() }), enabled: false },
      ],
    },
  ]));
}

async function backupNow() {
  try {
    const file = await server.backup();
    const { response } = await dialog.showMessageBox(win, { type: 'info', message: t('backupDone'), detail: file, buttons: [t('ok'), t('showFile')], noLink: true });
    if (response === 1) shell.showItemInFolder(file);
  } catch (e) {
    dialog.showErrorBox(t('backup'), String(e));
  }
}
