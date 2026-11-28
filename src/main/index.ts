import { join } from 'node:path'
import { app, BrowserWindow, ipcMain, nativeTheme } from 'electron'
import type { ClaudeCheckResult } from '../shared/claude-check'
import { checkClaude } from './claude-check'
import { platform } from './platform'

let claudeCheck: Promise<ClaudeCheckResult> | undefined

/**
 * Ein Erfolg gilt, bis die App beendet wird: Weitere Fenster prüfen nicht neu.
 * Nach einem Fehler prüft der nächste Aufruf wieder.
 */
function checkClaudeOnce(): Promise<ClaudeCheckResult> {
  claudeCheck ??= checkClaude(platform).then((result) => {
    if (!result.ok) claudeCheck = undefined
    return result
  })
  return claudeCheck
}

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1200,
    height: 800,
    // Gleiche Farbe wie in der Oberfläche, damit beim Öffnen nichts weiß aufblitzt.
    backgroundColor: '#1e1e1e',
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs')
    }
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
  ipcMain.handle('claude:check', checkClaudeOnce)
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Auf macOS bleibt die App ohne Fenster im Dock.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
