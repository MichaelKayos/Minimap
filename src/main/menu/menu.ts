/**
 * Das Menü der App: was seine Befehle tun und wann seine Einträge an sind. Das
 * Menü selbst setzt der Port `MenuHost` (`adapters/electron/menus.ts`).
 */
import {
  appMenuCommands,
  windowCommandIds,
  type AppMenuCommand,
  type AppMenuState,
  type MainCommandId,
  type RunnableCommandId,
  type WindowCommandId
} from '../../shared/app-menu-commands'
import { execute, type Handlers } from '../../shared/commands'
import type { AppFiles, SystemHost } from '../host'
import type { EnvironmentOpener } from '../environment'
import { publish, type Broadcast } from '../page/publish'
import type { Diagnostics } from '../ports/diagnostics'
import type { AppCommands, MenuActions, MenuContext, MenuHost, UserCommands, UserMenuEntry } from '../ports/menu-host'
import { showNotice } from '../page/window-notice'
import type { HostPlatform } from '../ports/host-platform'
import type { CliCalls } from '../ports/agent-cli'
import { claudeVersionOf } from './about'
import type { AppWindows } from '../windows'
import type { ZoomStep } from '../ports/app-windows'
import type { WindowRegistry } from '../ports/window-registry'
import type { WindowConnection } from '../ports/connection'
import type { Logger } from '../ports/logger'
import type { AppLanguage } from '../i18n'
import { messages, processLanguage } from '../../shared/i18n/current'
import type { ClaudeReady } from '../claude-check'
import { AUTO_SAVE_MENU_ID, ENVIRONMENT_ONLY, NEEDS_CLAUDE, PLUGIN_COMMANDS, SIDEBAR_MENU_ID } from './app-menu-items'
import { corePlugins } from '../../shared/plugins'
import { switchedOff } from '../../shared/plugins/order'
import { stoppedCommands } from '../../shared/plugins/registry'
import { app as appContract } from '../../shared/contract/app'
import type { Settings } from '../settings'
import type { AppShell } from '../ports/app-shell'
import type { Disposable } from '../ports/disposable'
import type { LocalEvents } from '../page/local-events'

/** Was das Menü der App von außen braucht. Kommt aus dem Zusammenbau (`app/compose.ts`). */
export interface MenuParts {
  /** Das native Menü (Port `MenuHost`). */
  menus: MenuHost
  platform: HostPlatform
  /** Der Startdienst; „Über Minimap“ fragt darüber `claude --version` (`claude.sessions`, cli-aufrufe/03). */
  claudeCalls: Pick<CliCalls, 'run'>
  appFiles: Pick<AppFiles, 'info' | 'logFolder'>
  settings: Pick<Settings, 'get' | 'set' | 'onSet'>
  opener: Pick<EnvironmentOpener, 'chooseEnvironment'>
  broadcast: Broadcast
  diagnostics: Diagnostics
  host: Pick<SystemHost, 'dialog' | 'shell'>
  windows: Pick<AppWindows, 'showStartWindow' | 'zoomPage' | 'closeWindow' | 'openDevTools'>
  registry: Pick<WindowRegistry, 'focusedPage' | 'environmentOf'>
  language: AppLanguage
  claudeReady: ClaudeReady
  log: Pick<Logger, 'error'>
  /** Die Ereignisse der App; das Menü meldet sich nur hierüber an, nicht direkt an `app` (architecture/81). */
  shell: Pick<AppShell, 'on'>
  /**
   * Die Abonnenten im Hauptprozess (architecture/135): Die Einträge der Erweiterungen folgen `extension.enabled` und
   * `extension.disabled` aus der Liste, nicht einer eigenen Hörerin an den Einstellungen.
   */
  events: Pick<LocalEvents, 'on'>
  /** „Ohne Erweiterungen neu starten“ (erweiterungen/12, Q23): über den Ablauf zum Beenden. */
  restartWithoutExtensions?: () => void
  /** Die Befehle der Nutzer-Erweiterungen des Fensters vorn (erweiterungen/28); ohne stehen keine im Menü. */
  userCommands?: UserCommands
}

/** Was einen Neubau des Menüs verlangt: IDs, Titel, Tasten und Plätze der Einträge von Nutzern. */
const signatureOf = (entries: readonly UserMenuEntry[]): string => JSON.stringify(entries)

const isWindowCommand = (id: RunnableCommandId): id is WindowCommandId =>
  (windowCommandIds as readonly string[]).includes(id)

/**
 * Baut das Menü und baut es neu, sobald sich die Sprache ändert. Die Fenster erfahren es auch.
 * Der Abbau nimmt jeden Zuhörer des Menüs wieder ab (architecture/81). `run` führt einen Befehl
 * aus der Suche eines Fensters aus, über dieselben Handler wie das Menü (suche/02).
 */
export function installMenu(parts: MenuParts): Disposable & AppCommands {
  const {
    menus,
    platform,
    claudeCalls,
    appFiles,
    settings,
    opener,
    broadcast,
    diagnostics,
    windows,
    registry,
    language,
    claudeReady,
    events,
    log
  } = parts
  const { dialog, shell } = parts.host

  /**
   * Gleicht das Häkchen „Ansicht → Seitenleiste“ mit dem Stand ab: Häkchen heißt
   * „Seitenleiste ist zu sehen“ (app-rahmen/31). Auch wenn sich der Stand nicht
   * ändert: Electron hat das Häkchen beim Klick schon umgelegt.
   */
  function syncSidebarMenuItem(): void {
    menus.setChecked(SIDEBAR_MENU_ID, !settings.get('sidebarCollapsed'))
  }

  /** Zeigt das Fenster vorn eine Umgebung? Ohne Fenster vorn bleibt alles an. */
  function focusedIsEnvironment(): boolean {
    const focused = registry.focusedPage()
    if (!focused) return true
    return registry.environmentOf(focused) !== null
  }

  /** Die Befehle der Erweiterungen, die gerade nicht laufen (erweiterungen/07). */
  const stopped = (): ReadonlySet<string> =>
    stoppedCommands(corePlugins, switchedOff(corePlugins, settings.get('pluginSwitches')))

  /**
   * Die Einträge einer Umgebung sind im Fenster der Startseite aus (U14); die für
   * eine neue Session auch, solange Claude Code nicht geprüft und bereit ist (app-rahmen/32).
   * Die einer Erweiterung, solange sie nicht läuft (erweiterungen/07).
   */
  function updateEnvironmentItems(): void {
    const enabled = focusedIsEnvironment()
    const off = stopped()
    for (const id of new Set([...ENVIRONMENT_ONLY, ...PLUGIN_COMMANDS])) {
      const here = !ENVIRONMENT_ONLY.includes(id) || (enabled && (!NEEDS_CLAUDE.includes(id) || claudeReady.ready()))
      menus.setEnabled(id, here && !off.has(id))
    }
  }

  async function changeDiagnostics(record: boolean): Promise<void> {
    menus.setEnabled('diagnostics-start', false)
    menus.setEnabled('diagnostics-stop', false)
    try {
      if (record) await diagnostics.startDiagnostics(platform.id)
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
  async function showAbout(page: WindowConnection | null): Promise<void> {
    const version = claudeCalls.run('claude.sessions', { values: { version: 'present' } })
    const claude = await version.then(claudeVersionOf, (error: unknown) => {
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

  function showCrashFolder(): Promise<void> {
    return openFolder(
      diagnostics.crashFolder(),
      'diagnostics.open-crash-folder',
      messages().dialogs.diagnostics.crashFolderFailed
    )
  }

  const zoom =
    (step: ZoomStep) =>
    ({ page }: MenuContext): void => {
      if (page) windows.zoomPage(page, step)
    }

  /** Was die Befehle tun, die der Hauptprozess selbst ausführt (`window` fehlt im Register). */
  const commands: Required<Handlers<MainCommandId, MenuContext>> = {
    'open-folder': ({ page }) => {
      opener.chooseEnvironment(page).catch((error: unknown) => log.error('menu.open-folder', error))
    },
    'auto-save': ({ checked }) => settings.set('autoSave', checked),
    'start-page': () => windows.showStartWindow(),
    'window-close': ({ page }) => {
      if (page) windows.closeWindow(page)
    },
    // Nicht über die Rollen von Electron: Nach dem Zoomen müssen die Fensterknöpfe mitgehen (app-rahmen/28).
    'zoom-reset': zoom('reset'),
    'zoom-in': zoom('in'),
    'zoom-out': zoom('out'),
    about: ({ page }) => void showAbout(page),
    'log-folder': () =>
      void openFolder(appFiles.logFolder(), 'menu.log-folder', messages().dialogs.about.logFolderFailed),
    'restart-without-extensions': () => parts.restartWithoutExtensions?.(),
    'diagnostics-start': () => void changeDiagnostics(true),
    'diagnostics-stop': () => void changeDiagnostics(false),
    'diagnostics-folder': () => void showDiagnosticFolder(),
    'diagnostics-crash-folder': () => void showCrashFolder(),
    'diagnostics-devtools': ({ page }) => {
      if (page) windows.openDevTools(page)
    }
  }

  const actions: MenuActions = {
    toWindow: ({ page }, id) => {
      // Electron hat das Häkchen schon umgelegt; das Fenster meldet den neuen Stand, bis dahin gilt der alte.
      if (id === SIDEBAR_MENU_ID) syncSidebarMenuItem()
      // An das Fenster, in dem gewählt wurde (`followCommands`); auch die Startseite, etwa für „Tastenkürzel“.
      if (page) publish(page, appContract.commandRequested, id)
    },
    run: (context, id) => void execute(commands, id, context),
    setLanguage: language.setLanguageSetting,
    // An das Fenster, in dem gewählt wurde; es findet den Besitzer und lädt das Bündel beim ersten Mal.
    toUser: ({ page }, id) => {
      if (page) publish(page, appContract.userCommandRequested, id)
    }
  }

  /** Die Einträge von Nutzern für das Fenster vorn, in der Sprache der App. */
  function userEntries(): readonly UserMenuEntry[] {
    const focused = registry.focusedPage()
    const environment = focused ? registry.environmentOf(focused)?.path : undefined
    return parts.userCommands?.commands(environment, processLanguage()) ?? []
  }
  let built = ''

  /** Aus der Suche: nur, was im Menü dieses Fensters gerade wählbar wäre. */
  function runFromSearch(page: WindowConnection, id: RunnableCommandId): void {
    const command: AppMenuCommand = appMenuCommands[id]
    const state: AppMenuState = {
      host: platform.id,
      inEnvironment: registry.environmentOf(page) !== null,
      claudeReady: claudeReady.ready(),
      recording: diagnostics.diagnosticsRecording()
    }
    if (command.visible?.(state) === false || command.enabled?.(state) === false || stopped().has(id)) return
    const context = { page, checked: false }
    if (isWindowCommand(id)) actions.toWindow(context, id)
    else actions.run(context, id)
  }

  function buildMenu(user = userEntries()): void {
    built = signatureOf(user)
    menus.setAppMenu(actions, {
      user,
      messages: messages(),
      language: language.languageSetting(),
      recording: diagnostics.diagnosticsRecording(),
      inEnvironment: focusedIsEnvironment(),
      packaged: appFiles.info().packaged,
      autoSave: settings.get('autoSave'),
      sidebarCollapsed: settings.get('sidebarCollapsed')
    })
    updateEnvironmentItems()
  }

  /** Baut neu, wenn die Einträge von Nutzern anders wären als beim letzten Bau; sonst nur die Schalter. */
  function rebuildForUsers(): void {
    const user = userEntries()
    if (signatureOf(user) === built) updateEnvironmentItems()
    else buildMenu(user)
  }

  buildMenu()
  // Erst nach dem Anlegen: Das Fenster einer Umgebung ist dann als solches bekannt.
  const focused = parts.shell.on('browser-window-focus', () => void setImmediate(rebuildForUsers))
  const unsubscribe = [
    parts.userCommands?.onChanged(rebuildForUsers) ?? (() => undefined),
    claudeReady.onChanged(updateEnvironmentItems),
    settings.onSet((key) => {
      if (key === 'sidebarCollapsed') syncSidebarMenuItem()
      // Auch von der Seite Einstellungen (app-rahmen/75): Das Häkchen folgt.
      if (key === 'autoSave') menus.setChecked(AUTO_SAVE_MENU_ID, settings.get('autoSave'))
    }),
    // Aus- und Einschalten in der Liste; ein Fehlschlag der Aufsicht ändert die Einstellung nicht.
    events.on('extension.enabled', updateEnvironmentItems),
    events.on('extension.disabled', updateEnvironmentItems, { where: { reason: 'switched-off' } }),
    language.onLanguageChanged((chosen) => {
      buildMenu()
      broadcast(appContract.languageChanged, chosen)
    })
  ]
  return {
    run: runFromSearch,
    recording: () => diagnostics.diagnosticsRecording(),
    dispose() {
      focused.dispose()
      for (const stop of unsubscribe) stop()
    }
  }
}
