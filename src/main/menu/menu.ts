import { mkdir } from 'node:fs/promises'
import { Menu } from 'electron'
import type { EventEntry } from '../../shared/contract/define'
import { newSession } from '../../shared/contract/new-session'
import { search } from '../../shared/contract/search'
import { setup } from '../../shared/contract/setup'
import { go } from '../../shared/contract/go'
import { preview } from '../../shared/contract/preview'
import type { AppFiles } from '../host/app-files'
import type { AutoSave } from '../explorer/auto-save'
import type { EnvironmentOpener } from '../environment/open-environment'
import { publish, type Broadcast } from '../page/publish'
import type { Diagnostics } from '../diagnostics/diagnostics'
import type { SystemHost } from '../host/system-host'
import { showNotice } from '../windows/window-notice'
import type { HostPlatform, PlatformId } from '../ports/host-platform'
import { claudeVersionOf } from './about'
import { pageOfWindow, type AppWindows } from '../windows/windows'
import type { WindowRegistry } from '../ports/window-registry'
import type { Page } from '../ports/page'
import type { Logger } from '../ports/logger'
import type { AppLanguage } from '../i18n/language'
import { messages } from '../../shared/i18n/current'
import type { ClaudeReady } from '../claude-check/claude-ready'
import { ENVIRONMENT_ONLY, menuTemplate, NEEDS_CLAUDE, syncSidebarItem } from './menu-template'
import { app as appContract } from '../../shared/contract/app'
import type { SidebarCollapsed } from '../sidebar/sidebar-collapsed'
import type { AppShell } from '../ports/app-shell'
import type { Disposable } from '../ports/disposable'

/** Nur ein Umgebungs-Fenster hört darauf. */
function request(page: Page | null, entry: EventEntry<void>): void {
  if (page) publish(page, entry, undefined)
}

/** Was das Menü der App von außen braucht. Kommt aus dem Zusammenbau (`app/compose.ts`). */
export interface MenuParts {
  platform: HostPlatform
  appFiles: Pick<AppFiles, 'info' | 'logFolder'>
  autoSave: AutoSave
  opener: Pick<EnvironmentOpener, 'chooseEnvironment'>
  broadcast: Broadcast
  diagnostics: Diagnostics
  host: Pick<SystemHost, 'dialog' | 'shell'>
  windows: Pick<AppWindows, 'showStartWindow' | 'zoomPage'>
  registry: Pick<WindowRegistry, 'focusedPage' | 'environmentOf'>
  language: AppLanguage
  claudeReady: ClaudeReady
  sidebar: SidebarCollapsed
  log: Pick<Logger, 'error'>
  /** Die Ereignisse der App; das Menü meldet sich nur hierüber an, nicht direkt an `app` (technik/148). */
  shell: Pick<AppShell, 'on'>
}

/**
 * Baut das Menü und baut es neu, sobald sich die Sprache ändert. Die Fenster erfahren es auch.
 * Der Abbau nimmt jeden Zuhörer des Menüs wieder ab (technik/148).
 */
export function installMenu(parts: MenuParts): Disposable {
  const {
    platform,
    appFiles,
    autoSave,
    opener,
    broadcast,
    diagnostics,
    windows,
    registry,
    language,
    claudeReady,
    sidebar,
    log
  } = parts
  const { dialog, shell } = parts.host

  /** Gleicht das Häkchen „Ansicht → Seitenleiste“ mit dem Stand ab (`syncSidebarItem`). */
  function syncSidebarMenuItem(): void {
    syncSidebarItem(Menu.getApplicationMenu(), sidebar.sidebarCollapsed())
  }

  /** Zeigt das Fenster vorn eine Umgebung? Ohne Fenster vorn bleibt alles an. */
  function focusedIsEnvironment(): boolean {
    const focused = registry.focusedPage()
    if (!focused) return true
    return registry.environmentOf(focused) !== null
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
      if (item) item.enabled = enabled && (!NEEDS_CLAUDE.includes(id) || claudeReady.ready())
    }
  }

  async function changeDiagnostics(host: PlatformId, record: boolean): Promise<void> {
    const menu = Menu.getApplicationMenu()
    const start = menu?.getMenuItemById('diagnostics-start')
    const stop = menu?.getMenuItemById('diagnostics-stop')
    if (start) start.enabled = false
    if (stop) stop.enabled = false
    try {
      if (record) await diagnostics.startDiagnostics(host)
      else await diagnostics.stopDiagnostics()
    } catch (error) {
      log.error(record ? 'diagnostics.start' : 'diagnostics.stop', error)
      showNotice(dialog, registry.focusedPage(), {
        message: record ? messages().dialogs.diagnostics.startFailed : messages().dialogs.diagnostics.stopFailed
      })
    } finally {
      // Neu holen: Ein Wechsel der Sprache kann das Menü inzwischen neu gebaut haben.
      const latest = Menu.getApplicationMenu()
      const started = latest?.getMenuItemById('diagnostics-start')
      const stopped = latest?.getMenuItemById('diagnostics-stop')
      if (started) started.enabled = !diagnostics.diagnosticsRecording()
      if (stopped) stopped.enabled = diagnostics.diagnosticsRecording()
    }
  }

  /** Öffnet einen Ordner; geht das nicht, sagt eine Meldung es. */
  async function openFolder(directory: string, operation: string, failed: string): Promise<void> {
    try {
      await mkdir(directory, { recursive: true })
      const error = await shell.openPath(directory)
      if (error) throw new Error(error)
    } catch (error) {
      log.error(operation, error)
      showNotice(dialog, registry.focusedPage(), { message: failed })
    }
  }

  /** „Über Minimap“ unter Windows. Die Version von `claude` fragt es jedes Mal neu. */
  async function showAbout(page: Page | null): Promise<void> {
    const claude = await platform.runClaude(['--version']).then(claudeVersionOf, (error: unknown) => {
      log.error('about.claude-version', error)
      return null
    })
    const text = messages().dialogs.about
    await dialog.message(page, {
      kind: 'info',
      message: text.message,
      detail: text.detail(appFiles.info().version, appFiles.info().runtime, claude)
    })
  }

  function showDiagnosticFolder(): Promise<void> {
    return openFolder(
      diagnostics.diagnosticFolder(),
      'diagnostics.open-folder',
      messages().dialogs.diagnostics.folderFailed
    )
  }

  function buildMenu(): void {
    const host = platform.id
    Menu.setApplicationMenu(
      Menu.buildFromTemplate(
        menuTemplate(
          host,
          {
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
            setAutoSave: autoSave.setAutoSave,
            openFolder: (page) => {
              opener.chooseEnvironment(page).catch((error: unknown) => log.error('menu.open-folder', error))
            },
            go: (page, command) => {
              if (page) publish(page, go.requested, command)
            },
            startPage: windows.showStartWindow,
            startDiagnostics: () => void changeDiagnostics(host, true),
            stopDiagnostics: () => void changeDiagnostics(host, false),
            openDiagnosticFolder: () => void showDiagnosticFolder(),
            about: (page) => void showAbout(page),
            openLogFolder: () =>
              void openFolder(appFiles.logFolder(), 'menu.log-folder', messages().dialogs.about.logFolderFailed),
            setLanguage: language.setLanguageSetting,
            zoom: (page, step) => {
              if (page) windows.zoomPage(page, step)
            }
          },
          {
            messages: messages(),
            language: language.languageSetting(),
            recording: diagnostics.diagnosticsRecording(),
            inEnvironment: focusedIsEnvironment(),
            packaged: appFiles.info().packaged,
            autoSave: autoSave.autoSaveOn(),
            sidebarCollapsed: sidebar.sidebarCollapsed()
          }
        )
      )
    )
    updateEnvironmentItems()
  }

  buildMenu()
  // Erst nach dem Anlegen: Das Fenster einer Umgebung ist dann als solches bekannt.
  const focused = parts.shell.on('browser-window-focus', () => void setImmediate(updateEnvironmentItems))
  const unsubscribe = [
    claudeReady.onChanged(updateEnvironmentItems),
    sidebar.onSidebarCollapsedSet(syncSidebarMenuItem),
    language.onLanguageChanged((chosen) => {
      buildMenu()
      broadcast(appContract.languageChanged, chosen)
    })
  ]
  return {
    dispose() {
      focused.dispose()
      for (const stop of unsubscribe) stop()
    }
  }
}
