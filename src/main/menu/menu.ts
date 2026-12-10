/**
 * Das Menü der App: was seine Befehle tun und wann seine Einträge an sind. Das
 * Menü selbst setzt der Port `MenuHost` (`adapters/electron/menus.ts`).
 */
import type { EventEntry } from '../../shared/contract/define'
import { newSession } from '../../shared/contract/new-session'
import { shell as shellContract } from '../../shared/contract/shell'
import { search } from '../../shared/contract/search'
import { setup } from '../../shared/contract/setup'
import { go } from '../../shared/contract/go'
import { preview } from '../../shared/contract/preview'
import type { AppFiles, SystemHost } from '../host'
import type { AutoSave } from '../explorer'
import type { EnvironmentOpener } from '../environment'
import { publish, type Broadcast } from '../page/publish'
import type { Diagnostics } from '../ports/diagnostics'
import type { MenuHost } from '../ports/menu-host'
import { showNotice } from '../page/window-notice'
import type { HostPlatform, PlatformId } from '../ports/host-platform'
import { claudeVersionOf } from './about'
import type { AppWindows } from '../windows'
import type { WindowRegistry } from '../ports/window-registry'
import type { Page } from '../ports/page'
import type { Logger } from '../ports/logger'
import type { AppLanguage } from '../i18n'
import { messages } from '../../shared/i18n/current'
import type { ClaudeReady } from '../claude-check'
import { ENVIRONMENT_ONLY, NEEDS_CLAUDE, SIDEBAR_MENU_ID } from './app-menu-items'
import { app as appContract } from '../../shared/contract/app'
import type { SidebarCollapsed } from '../sidebar'
import type { AppShell } from '../ports/app-shell'
import type { Disposable } from '../ports/disposable'

/** Nur ein Umgebungs-Fenster hört darauf. */
function request(page: Page | null, entry: EventEntry<void>): void {
  if (page) publish(page, entry, undefined)
}

/** Was das Menü der App von außen braucht. Kommt aus dem Zusammenbau (`app/compose.ts`). */
export interface MenuParts {
  /** Das native Menü (Port `MenuHost`). */
  menus: MenuHost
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
    menus,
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

  /**
   * Gleicht das Häkchen „Ansicht → Seitenleiste“ mit dem Stand ab: Häkchen heißt
   * „Seitenleiste ist zu sehen“ (app-rahmen/31). Auch wenn sich der Stand nicht
   * ändert: Electron hat das Häkchen beim Klick schon umgelegt.
   */
  function syncSidebarMenuItem(): void {
    menus.setChecked(SIDEBAR_MENU_ID, !sidebar.sidebarCollapsed())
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
    const enabled = focusedIsEnvironment()
    for (const id of ENVIRONMENT_ONLY) {
      menus.setEnabled(id, enabled && (!NEEDS_CLAUDE.includes(id) || claudeReady.ready()))
    }
  }

  async function changeDiagnostics(host: PlatformId, record: boolean): Promise<void> {
    menus.setEnabled('diagnostics-start', false)
    menus.setEnabled('diagnostics-stop', false)
    try {
      if (record) await diagnostics.startDiagnostics(host)
      else await diagnostics.stopDiagnostics()
    } catch (error) {
      log.error(record ? 'diagnostics.start' : 'diagnostics.stop', error)
      showNotice(dialog, registry.focusedPage(), {
        message: record ? messages().dialogs.diagnostics.startFailed : messages().dialogs.diagnostics.stopFailed
      })
    } finally {
      // Nach der Kennung: Ein Wechsel der Sprache kann das Menü inzwischen neu gebaut haben.
      menus.setEnabled('diagnostics-start', !diagnostics.diagnosticsRecording())
      menus.setEnabled('diagnostics-stop', diagnostics.diagnosticsRecording())
    }
  }

  /** Öffnet einen Ordner, auch einen, den es noch nicht gibt; geht das nicht, sagt eine Meldung es. */
  async function openFolder(directory: string, operation: string, failed: string): Promise<void> {
    try {
      const error = await shell.openFolder(directory)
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
    menus.setAppMenu(
      {
        newSession: (page) => request(page, newSession.requested),
        newSessionDialog: (page) => request(page, newSession.dialogRequested),
        newTerminal: (page) => request(page, shellContract.requested),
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
