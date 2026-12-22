'use strict';

const { app, BrowserWindow, dialog, ipcMain, Menu } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { countFile } = require('./src/counter');

const dataFile = () => path.join(app.getPath('userData'), 'data.json');

ipcMain.handle('load', () => {
  let text;
  try {
    text = fs.readFileSync(dataFile(), 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return { state: null };
    throw err;
  }
  try {
    return { state: JSON.parse(text) };
  } catch {
    // Keep the damaged file so the next save does not destroy it.
    fs.copyFileSync(dataFile(), `${dataFile()}.broken-${Date.now()}`);
    return { state: null, broken: true };
  }
});

ipcMain.handle('save', (_event, state) => {
  const tmp = `${dataFile()}.tmp`;
  fs.mkdirSync(path.dirname(tmp), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, dataFile());
});

ipcMain.handle('pick-files', async (event) => {
  const result = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), {
    properties: ['openFile', 'multiSelections'],
  });
  if (result.canceled) return [];
  const files = [];
  for (const file of result.filePaths) {
    files.push({ name: path.parse(file).name, pages: await countFile(file) });
  }
  return files;
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1000,
    height: 760,
    minWidth: 620,
    minHeight: 500,
    title: 'المتراكم',
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.loadFile(path.join(__dirname, 'src', 'index.html'));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (win) { win.restore(); win.focus(); }
  });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
