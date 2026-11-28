import { join } from 'node:path'
import { app, BrowserWindow, nativeTheme } from 'electron'

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1200,
    height: 800,
    // Gleiche Farbe wie in der Oberfläche, damit beim Öffnen nichts weiß aufblitzt.
    backgroundColor: '#1e1e1e'
  })

  const devServerUrl = process.env['ELECTRON_RENDERER_URL']
  if (!app.isPackaged && devServerUrl) {
    window.loadURL(devServerUrl)
  } else {
    window.loadFile(join(import.meta.dirname, '../renderer/index.html'))
  }
}

nativeTheme.themeSource = 'dark'

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Auf macOS bleibt die App ohne Fenster im Dock.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
