import { mkdir } from 'node:fs/promises'
import { app, BrowserWindow, Menu, shell, type BaseWindow } from 'electron'
import type { EventEntry } from '../shared/contract/define'
import { newSession } from '../shared/contract/new-session'
import { search } from '../shared/contract/search'
import { setup } from '../shared/contract/setup'
import { go } from '../shared/contract/go'
import { preview } from '../shared/contract/preview'
import { autoSaveOn, setAutoSave } from './auto-save'
import { chooseEnvironment } from './open-environment'
import { publish } from './ipc/publish'
import {
  diagnosticFolder,
  diagnosticsRecording,
  startDiagnostics,
  stopDiagnostics
} from './diagnostics'
import { showMessage } from './message-box'
import { showNotice } from './window-notice'
import type { HostPlatform, PlatformId } from './ports/host-platform'
import { claudeVersionOf } from './about'
import { environmentWindowContents, showStartWindow } from './windows'
import { logError } from './logger'
import { languageSetting, onLanguageChanged, setLanguageSetting } from './language'
import { messages } from '../shared/i18n/current'
import { claudeReady, onClaudeReadyChanged } from './claude-ready'
import { ENVIRONMENT_ONLY, menuTemplate, NEEDS_CLAUDE } from './menu-template'
import { app as appContract } from '../shared/contract/app'
import { changeZoom } from './title-bar'
import { sidebarCollapsed, syncSidebarMenuItem } from './sidebar-collapsed'

/** Nur ein Umgebungs-Fenster hört darauf. */
function request(window: BaseWindow | undefined, entry: EventEntry<void>): void {
  if (window instanceof BrowserWindow) publish(window.webContents, entry, undefined)
}

/** Zeigt das Fenster vorn eine Umgebung? Ohne Fenster vorn bleibt alles an. */
function focusedIsEnvironment(): boolean {
  const focused = BrowserWindow.getFocusedWindow()
  if (!focused) return true
  return environmentWindowContents().some(({ contents }) => contents === focused.webContents)
}

/**
 * Die Einträge einer Umgebung sind im Fenster der Startseite aus (U14); die für
 * eine neue Session auch, solange Claude Code nicht geprüft und bereit ist (app-rahmen/32).
 */
function updateEnvironmentItems(): void {
  const menu = Menu.getApplicationMenu()
  const enabled = focusedIsEnvironment()
  for (const id of ENVIRONMENT_ONLY) {
    const item = menu?.getMenuItemById(id)
    if (item) item.enabled = enabled && (!NEEDS_CLAUDE.includes(id) || claudeReady())
  }
}

async function changeDiagnostics(host: PlatformId, record: boolean): Promise<void> {
  const menu = Menu.getApplicationMenu()
  const start = menu?.getMenuItemById('diagnostics-start')
  const stop = menu?.getMenuItemById('diagnostics-stop')
  if (start) start.enabled = false
  if (stop) stop.enabled = false
  try {
    if (record) await startDiagnostics(host)
    else await stopDiagnostics()
  } catch (error) {
    logError(record ? 'diagnostics.start' : 'diagnostics.stop', error)
    showNotice(BrowserWindow.getFocusedWindow(), {
      message: record ? messages().dialogs.diagnostics.startFailed : messages().dialogs.diagnostics.stopFailed
    })
  } finally {
    // Neu holen: Ein Wechsel der Sprache kann das Menü inzwischen neu gebaut haben.
    const latest = Menu.getApplicationMenu()
    const started = latest?.getMenuItemById('diagnostics-start')
    const stopped = latest?.getMenuItemById('diagnostics-stop')
    if (started) started.enabled = !diagnosticsRecording()
    if (stopped) stopped.enabled = diagnosticsRecording()
  }
}

/** Öffnet einen Ordner; geht das nicht, sagt eine Meldung es. */
async function openFolder(directory: string, operation: string, failed: string): Promise<void> {
  try {
    await mkdir(directory, { recursive: true })
    const error = await shell.openPath(directory)
    if (error) throw new Error(error)
  } catch (error) {
    logError(operation, error)
    showNotice(BrowserWindow.getFocusedWindow(), { message: failed })
  }
}

/** „Über Minimap“ unter Windows. Die Version von `claude` fragt es jedes Mal neu. */
async function showAbout(platform: HostPlatform, window: BaseWindow | undefined): Promise<void> {
  const claude = await platform.runClaude(['--version'])
    .then(claudeVersionOf, (error: unknown) => {
      logError('about.claude-version', error)
      return null
    })
  const text = messages().dialogs.about
  await showMessage(window ?? null, {
    type: 'info',
    message: text.message,
    detail: text.detail(app.getVersion(), process.versions.electron, claude)
  })
}

function showDiagnosticFolder(): Promise<void> {
  return openFolder(diagnosticFolder(), 'diagnostics.open-folder', messages().dialogs.diagnostics.folderFailed)
}

function buildMenu(platform: HostPlatform): void {
  const host = platform.id
  Menu.setApplicationMenu(
    Menu.buildFromTemplate(
      menuTemplate(host, {
        newSession: (window) => request(window, newSession.requested),
        newSessionDialog: (window) => request(window, newSession.dialogRequested),
        fileSearch: (window) => request(window, search.requested),
        save: (window) => request(window, preview.saveRequested),
        toggleSidebar: (window) => {
          // Electron hat das Häkchen schon umgelegt; das Fenster meldet den neuen Stand, bis dahin gilt der alte.
          syncSidebarMenuItem()
          request(window, appContract.sidebarToggleRequested)
        },
        setup: (window) => request(window, setup.requested),
        setAutoSave,
        openFolder: (window) => {
          const origin = window instanceof BrowserWindow ? window : null
          chooseEnvironment(origin).catch((error: unknown) => logError('menu.open-folder', error))
        },
        go: (window, command) => {
          if (window instanceof BrowserWindow) publish(window.webContents, go.requested, command)
        },
        startPage: showStartWindow,
        startDiagnostics: () => void changeDiagnostics(host, true),
        stopDiagnostics: () => void changeDiagnostics(host, false),
        openDiagnosticFolder: () => void showDiagnosticFolder(),
        about: (window) => void showAbout(platform, window),
        openLogFolder: () =>
          void openFolder(app.getPath('logs'), 'menu.log-folder', messages().dialogs.about.logFolderFailed),
        setLanguage: setLanguageSetting,
        zoom: (window, step) => {
          if (window instanceof BrowserWindow) changeZoom(host, window, step)
        }
      }, {
        messages: messages(),
        language: languageSetting(),
        recording: diagnosticsRecording(),
        inEnvironment: focusedIsEnvironment(),
        packaged: app.isPackaged,
        autoSave: autoSaveOn(),
        sidebarCollapsed: sidebarCollapsed()
      })
    )
  )
  updateEnvironmentItems()
}

/** Baut das Menü und baut es neu, sobald sich die Sprache ändert. Die Fenster erfahren es auch. */
export function installMenu(platform: HostPlatform): void {
  buildMenu(platform)
  // Erst nach dem Anlegen: Das Fenster einer Umgebung ist dann als solches bekannt.
  app.on('browser-window-focus', () => setImmediate(updateEnvironmentItems))
  onClaudeReadyChanged(updateEnvironmentItems)
  onLanguageChanged((language) => {
    buildMenu(platform)
    for (const window of BrowserWindow.getAllWindows()) {
      publish(window.webContents, appContract.languageChanged, language)
    }
  })
}
