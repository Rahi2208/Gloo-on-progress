import { app, BrowserWindow } from 'electron';
import { join } from 'node:path';
import { isolatedWebPreferences } from '../shared/window-policy';

async function openWindow(): Promise<void> {
  const window = new BrowserWindow({
    width: 420,
    height: 320,
    title: 'Gloo',
    webPreferences: {
      ...isolatedWebPreferences,
      preload: join(__dirname, '../preload/index.js'),
    },
  });

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());

  const devURL = process.env.GLOO_INTERNAL_DEV_URL;
  if (!app.isPackaged && devURL) {
    await window.loadURL(devURL);
    return;
  }
  await window.loadFile(join(__dirname, '../renderer/index.html'));
}

function showWindow(): void {
  void openWindow().catch(() => {
    console.error('Gloo failed to open its renderer.');
    app.exit(1);
  });
}

void app.whenReady().then(() => {
  showWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) showWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
