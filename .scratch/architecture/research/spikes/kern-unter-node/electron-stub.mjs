// Ersatz für das Modul `electron` unter reinem Node. Er zeichnet auf, welche Glieder der Hauptprozess berührt,
// und schreibt die Liste beim Ende nach SPIKE_REPORT. Was ein Node-Kern trivial selbst hätte (Pfade, Version,
// „bereit“, Sprache, Beenden), ist hier umgesetzt und in der Liste als `node` markiert; alles andere antwortet
// mit einem weiteren Aufzeichner und heißt `fehlt`.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const profile = process.env.SPIKE_PROFILE
if (!profile) throw new Error('SPIKE_PROFILE fehlt: Der Spike läuft nie gegen ein echtes Profil.')
const touched = new Map()
const note = (path, kind) => {
  const entry = touched.get(path) ?? { path, kind, count: 0 }
  entry.count += 1
  touched.set(path, entry)
}

function recorder(path, impl) {
  return new Proxy(function () {}, {
    get(_target, prop) {
      if (prop === 'then' || typeof prop === 'symbol') return undefined
      const child = `${path}.${prop}`
      if (impl && prop in impl) {
        note(child, 'node')
        return impl[prop]
      }
      note(child, 'fehlt')
      return recorder(child)
    },
    apply() {
      return recorder(`${path}()`)
    },
    construct() {
      note(`new ${path}`, 'fehlt')
      return recorder(`new ${path}`)
    },
    has: () => true
  })
}

const folder = (name) => {
  const path = join(profile, name === 'userData' ? '' : name)
  mkdirSync(path, { recursive: true })
  return path
}
const listeners = []
const appImpl = {
  isPackaged: false,
  dock: undefined,
  getPath: folder,
  setPath() {},
  getAppPath: () => process.cwd(),
  getName: () => 'Minimap',
  setName() {},
  getVersion: () => process.env.npm_package_version ?? '0.0.0-spike',
  getLocale: () => 'de',
  getPreferredSystemLanguages: () => ['de-DE'],
  isReady: () => true,
  whenReady: () => Promise.resolve(),
  requestSingleInstanceLock: () => true,
  disableHardwareAcceleration() {},
  setAppUserModelId() {},
  commandLine: { appendSwitch() {}, hasSwitch: () => false, getSwitchValue: () => '' },
  on(event) {
    listeners.push(event)
    return app
  },
  once(event) {
    listeners.push(event)
    return app
  },
  off: () => app,
  removeListener: () => app,
  exit: (code = 0) => process.exit(code),
  quit: () => process.exit(0)
}

export const app = recorder('app', appImpl)

// Jeder weitere Name, den der Build aus `electron` importiert; run.mjs prüft die Liste gegen den Build.
// Ohne Fenster gibt es keine Fenster: Diese Antworten hätte auch eine Hülle unter Node.
export const BrowserWindow = recorder('BrowserWindow', {
  getAllWindows: () => [],
  getFocusedWindow: () => null,
  fromWebContents: () => null
})
export const ClipboardItem = recorder('ClipboardItem')
export const View = recorder('View')
export const Menu = recorder('Menu')
export const MenuItem = recorder('MenuItem')
export const MessageChannelMain = recorder('MessageChannelMain')
export const Notification = recorder('Notification')
export const Tray = recorder('Tray')
export const WebContentsView = recorder('WebContentsView')
export const clipboard = recorder('clipboard')
export const contentTracing = recorder('contentTracing')
export const crashReporter = recorder('crashReporter')
export const dialog = recorder('dialog')
export const ipcMain = recorder('ipcMain')
export const nativeImage = recorder('nativeImage')
export const nativeTheme = recorder('nativeTheme')
export const net = recorder('net')
export const powerMonitor = recorder('powerMonitor')
export const powerSaveBlocker = recorder('powerSaveBlocker')
export const protocol = recorder('protocol')
export const safeStorage = recorder('safeStorage')
export const screen = recorder('screen')
export const session = recorder('session')
export const shell = recorder('shell')
export const systemPreferences = recorder('systemPreferences')
export const utilityProcess = recorder('utilityProcess')
export const webContents = recorder('webContents')
export const webFrameMain = recorder('webFrameMain')
export const desktopCapturer = recorder('desktopCapturer')
export const globalShortcut = recorder('globalShortcut')
export const autoUpdater = recorder('autoUpdater')
export default { app }

function writeReport(code) {
  const report = process.env.SPIKE_REPORT
  if (!report) return
  const rows = [...touched.values()]
  writeFileSync(report, JSON.stringify({ exitCode: code, appEvents: [...new Set(listeners)], touched: rows }, null, 2))
}
process.on('exit', writeReport)
// Unter Windows beendet der Lauf den Prozess hart: darum auch laufend schreiben.
setInterval(() => writeReport(null), 1_000).unref()
