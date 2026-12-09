import { mkdir } from 'node:fs/promises'
import { app, Menu } from 'electron'
import type { EventEntry } from '../shared/contract/define'
import { newSession } from '../shared/contract/new-session'
import { search } from '../shared/contract/search'
import { setup } from '../shared/contract/setup'
import { go } from '../shared/contract/go'
import { preview } from '../shared/contract/preview'
import { appInfo, logFolder } from './app-files'
import { autoSaveOn, setAutoSave } from './auto-save'
import { chooseEnvironment } from './open-environment'
import { broadcast, publish } from './ipc/publish'
import {
  diagnosticFolder,
  diagnosticsRecording,
  startDiagnostics,
  stopDiagnostics
} from './diagnostics'
import { dialogHost, shellHost } from './system-host'
import { showNotice } from './window-notice'
import type { HostPlatform, PlatformId } from './ports/host-platform'
import { claudeVersionOf } from './about'
import { pageOfWindow, showStartWindow, zoomPage } from './windows'
import { windowRegistry } from './window-registry'
import type { Page } from './ports/page'
import { logError } from './logger'
import { languageSetting, onLanguageChanged, setLanguageSetting } from './language'
import { messages } from '../shared/i18n/current'
import { claudeReady, onClaudeReadyChanged } from './claude-ready'
import { ENVIRONMENT_ONLY, menuTemplate, NEEDS_CLAUDE, syncSidebarItem } from './menu-template'
import { app as appContract } from '../shared/contract/app'
import { onSidebarCollapsedSet, sidebarCollapsed } from './sidebar-collapsed'

/** Nur ein Umgebungs-Fenster hört darauf. */
function request(page: Page | null, entry: EventEntry<void>): void {
  if (page) publish(page, entry, undefined)
}

/** Gleicht das Häkchen „Ansicht → Seitenleiste“ mit dem Stand ab (`syncSidebarItem`). */
function syncSidebarMenuItem(): void {
  syncSidebarItem(Menu.getApplicationMenu(), sidebarCollapsed())
}

/** Zeigt das Fenster vorn eine Umgebung? Ohne Fenster vorn bleibt alles an. */
function focusedIsEnvironment(): boolean {
  const windows = windowRegistry()
  const focused = windows.focusedPage()
  if (!focused) return true
  return windows.environmentOf(focused) !== null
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
    showNotice(windowRegistry().focusedPage(), {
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
    const error = await shellHost().openPath(directory)
    if (error) throw new Error(error)
  } catch (error) {
    logError(operation, error)
    showNotice(windowRegistry().focusedPage(), { message: failed })
  }
}

/** „Über Minimap“ unter Windows. Die Version von `claude` fragt es jedes Mal neu. */
async function showAbout(platform: HostPlatform, page: Page | null): Promise<void> {
  const claude = await platform.runClaude(['--version'])
    .then(claudeVersionOf, (error: unknown) => {
      logError('about.claude-version', error)
      return null
    })
  const text = messages().dialogs.about
  await dialogHost().message(page, {
    kind: 'info',
    message: text.message,
    detail: text.detail(appInfo().version, appInfo().runtime, claude)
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
        pageOf: pageOfWindow,
        newSession: (page) => request(page, newSession.requested),
        newSessionDialog: (page) => request(page, newSession.dialogRequested),
        fileSearch: (page) => request(page, search.requested),
        save: (page) => request(page, preview.saveRequested),
        toggleSidebar: (page) => {
          // Electron hat das Häkchen schon umgelegt; das Fenster meldet den neuen Stand, bis dahin gilt der alte.
          syncSidebarMenuItem()
          request(page, appContract.sidebarToggleRequested)
        },
        setup: (page) => request(page, setup.requested),
        setAutoSave,
        openFolder: (page) => {
          chooseEnvironment(page).catch((error: unknown) => logError('menu.open-folder', error))
        },
        go: (page, command) => {
          if (page) publish(page, go.requested, command)
        },
        startPage: showStartWindow,
        startDiagnostics: () => void changeDiagnostics(host, true),
        stopDiagnostics: () => void changeDiagnostics(host, false),
        openDiagnosticFolder: () => void showDiagnosticFolder(),
        about: (page) => void showAbout(platform, page),
        openLogFolder: () =>
          void openFolder(logFolder(), 'menu.log-folder', messages().dialogs.about.logFolderFailed),
        setLanguage: setLanguageSetting,
        zoom: (page, step) => {
          if (page) zoomPage(page, step)
        }
      }, {
        messages: messages(),
        language: languageSetting(),
        recording: diagnosticsRecording(),
        inEnvironment: focusedIsEnvironment(),
        packaged: appInfo().packaged,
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
  onSidebarCollapsedSet(syncSidebarMenuItem)
  onLanguageChanged((language) => {
    buildMenu(platform)
    broadcast(appContract.languageChanged, language)
  })
}
