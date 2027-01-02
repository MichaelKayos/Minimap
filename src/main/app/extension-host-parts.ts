/**
 * Der Erweiterungs-Host-Prozess im Zusammenbau (erweiterungen/12, Q12, Q23, ADR 0024): der Adapter
 * (`extensionHostIpc`, aus `AppParts.extensionHost`), die Aufsicht (`createExtensionHost`) und `router.serve` mit
 * demselben Build für Kern und Host. Hier statt in `compose.ts`, damit der Zusammenbau nur wenige Zeilen braucht.
 *
 * - `start` (nach den Routen) nimmt Verbindungen an und liest die Nutzerdaten; der Host startet, sobald der Lader
 *   Haupt-Teile kennt, und gleicht ab, wenn sich der Schalter `pluginSwitches` ändert. Ohne `AppParts.extensionHost`
 *   (Tests) startet nie einer.
 * - Die Werkzeuge „extensions“ für Agenten (erweiterungen/17): Die Regeln ihrer Antworten fragen Lader und Aufsicht
 *   (`extension-tool-answers.ts`); Grants und Pipe gehören der Erweiterungs-Entwicklung (erweiterungen/32). `reload`
 *   und `status` gelten für die Erweiterung, deren Ordner der Entwicklungsordner des Entwicklermodus ist
 *   (erweiterungen/13); nach `reload` erfahren es die Fenster (`extension.reloaded`).
 * - Schließt das letzte Fenster einer Umgebung (`closed`), vergisst der Lader ihren Ordner, und der Host gleicht ab:
 *   Haupt-Teile aus diesem Ordner enden. Der Host startet nur neu, wenn sich die Menge der Haupt-Teile ändert.
 * - Fähigkeiten aus Haupt-Teilen (erweiterungen/35): Stellvertreter im Register `capabilities`, solange die
 *   Erweiterung im Host laufen soll (`hostCapabilities`).
 * - Neu starten (Q23): Der Neustart ist ein Schritt beim Beenden (`Shutdown`), damit er nur kommt, wenn die App über
 *   den Ablauf zum Beenden wirklich endet (Rückfrage bei laufenden Sessions).
 */
import type { RuntimeObserver } from '../ports/runtime-observer'
import type { AbsolutePath } from '../../shared/brands'
import type { HostInfo } from '../../shared/host'
import { corePlugins } from '../../shared/plugins'
import type { PluginList } from '../../shared/agent-api/operations/plugins'
import { pluginList } from '../ipc/plugins/plugin-list'
import { createPluginService } from '../ipc/plugins/plugin-service'
import { userExtensions as userContract } from '../../shared/contract/user-extensions'
import { isSwitchedOff, USER_EXTENSIONS } from '../../shared/plugins/order'
import { pathPlatformFor } from '../../shared/path-containment'
import type { ContributedOperations } from '../agent-api'
import type { AppFiles } from '../host'
import type { AppLanguage } from '../i18n'
import type { CoreConnectionIpc } from '../adapters/electron/core-connection'
import type { ExtensionHostIpc } from '../adapters/electron/extension-host-port'
import { coreApiClient, type CoreApiClient } from '../ipc/plugins/core-context'
import type { Capabilities } from '../ipc/plugins/capabilities'
import { bindExtensionDiagnostics } from '../ipc/plugins/extension-diagnostics'
import { createExtensionHost, type ExtensionHost } from '../ipc/plugins/extension-host'
import { createExtensionStatus } from '../ipc/plugins/extension-status'
import { createExtensionSwitchEvents } from '../ipc/plugins/extension-switch-events'
import { createExtensionToolAnswers, type ExtensionToolAnswers } from '../ipc/plugins/extension-tool-answers'
import { hostCallers } from '../ipc/plugins/host-callers'
import { hostCapabilities } from '../ipc/plugins/host-capabilities'
import { developmentFolderOf } from '../ipc/plugins/trust-exemption'
import type { MainPart, UserExtensions } from '../ipc/plugins/user-extensions'
import type { HostRoutes } from '../ipc/routes/user-extensions'
import type { AppRouter } from '../ipc/sender'
import type { McpEndpoint } from '../mcp-endpoint'
import type { LiveEvents } from '../page/event-sink'
import type { ConnectionScopes } from '../page/connection-scope'
import type { Disposable } from '../ports/disposable'
import type { EventSink } from '../ports/event-sink'
import type { LocalEvents } from '../page/local-events'
import { app as contract } from '../../shared/contract/app'
import { messages } from '../../shared/i18n/current'
import { publish, type Broadcast } from '../page/publish'
import { createUserMenu, type UserMenu } from '../ipc/plugins/user-menu'
import type { ExtensionToolsHttpParts, McpToolServer } from '../ports/mcp-endpoint'
import type { DataFolder, KnowsDataFolder } from '../ports/data-folder'
import type { ExtensionToolCalls } from '../ports/local-tools'
import type { Logger } from '../ports/logger'
import type { WindowRegistry } from '../ports/window-registry'
import type { Settings } from '../settings'
import { extensionToolsServed, serveExtensionToolsOverHttp } from './extension-tools-http'
import type { Shutdown } from './lifecycle'

/** Was die App von außen für den Host bekommt (`AppParts.extensionHost`). */
export interface ExtensionHostAppParts {
  /** Der Adapter zum `utilityProcess` mit dem gebauten Einstieg. */
  ipc: ExtensionHostIpc
  /** Gestartet mit `--safe-mode` (Q23). */
  safeMode: boolean
  /** Merkt einen neuen Start vor, mit oder ohne Erweiterungen; er beginnt, wenn die App endet. */
  relaunch(safeMode: boolean): void
  /** Der Server „extensions“ am MCP-Endpunkt (mcp-server/04); ohne hängt unter `/mcp/extensions` nichts. */
  httpServer?(parts: ExtensionToolsHttpParts): McpToolServer
  /** Dieselben Werkzeuge im Prozess für die Schleife von Ollama (ollama-integration/10); ohne bietet sie keine an. */
  inProcess?(parts: ExtensionToolsHttpParts): ExtensionToolCalls
}

interface Options {
  diagnostics?: Pick<import('../diagnostics').ExtensionTraces, 'open'> | undefined
  runtime?: RuntimeObserver | undefined
  parts: ExtensionHostAppParts | undefined
  /** Die Verbindung der Kern-Erweiterungen im Prozess (erweiterungen/19, `AppParts.coreConnection`); ohne gibt es keine API. */
  core?: CoreConnectionIpc | undefined
  router: AppRouter
  /** Kern und Host nennen denselben Build: die Version der App. */
  appFiles: Pick<AppFiles, 'info' | 'file' | 'bundled'>
  /** Mit der Sprache, was der Host mit `welcome` bekommt (`Boot`); gelesen beim Start, wenn sie feststeht. */
  platform: Pick<HostInfo, 'id'>
  language: Pick<AppLanguage, 'chosenLanguage'>
  scopes: Pick<ConnectionScopes, 'endScopeOf'>
  userExtensions: Pick<
    UserExtensions,
    | 'list'
    | 'mainParts'
    | 'readyManifests'
    | 'release'
    | 'exemptionChanged'
    | 'environmentOf'
    | 'keyOf'
    | 'shownManifests'
    | 'onChanged'
  >
  /** An alle Fenster: die Statuswörter der Haupt-Teile (`user-extensions.status`, erweiterungen/28). */
  broadcast: Broadcast
  /** Das Register der Fähigkeiten im Hauptprozess: Haupt-Teile bieten über den Host an (erweiterungen/35). */
  capabilities?: Pick<Capabilities, 'add' | 'get' | 'onChange'>
  /** Wo sich anmeldet, wer das Tor rufen darf (agenten-zugriff/48). */
  operations: Pick<ContributedOperations, 'add'>
  settings: Pick<Settings, 'get' | 'onSet'>
  /** Trennt der Kern den Host wegen `slow-consumer`, erfährt die Aufsicht den Cursor zum Nachlesen (ADR 0027). */
  liveEvents: Pick<LiveEvents, 'onSlowConsumer'>
  /** Der Sink: Erweiterung an oder aus (erweiterungen/20, `extension-switch-events.ts`). */
  events: Pick<EventSink, 'publish'>
  /** Die Abonnenten im Hauptprozess: Der Host gleicht ab, wenn die Liste eine Erweiterung an- oder ausschaltet (architecture/135). */
  localEvents: Pick<LocalEvents, 'on'>
  log: Pick<Logger, 'error' | 'info'>
  /** Der MCP-Endpunkt: Die Werkzeuge „extensions“ hängen sich unter `/mcp/extensions` ein (mcp-server/04). */
  mcpEndpoint: Pick<McpEndpoint, 'mount'>
  /**
   * Die offenen Ordner: Wartet ein Haupt-Teil auf `environment.opened`, startet er dann gleich (erweiterungen/19); nur
   * deren Ordner zählen am MCP-Endpunkt (mcp-server/04, Q18).
   */
  registry: Pick<WindowRegistry, 'environmentPages' | 'focusedPage'>
  openEnvironments(): readonly AbsolutePath[]
  /**
   * Der Ablauf zum Beenden (`quitFlow`): `request` beendet die App; bricht die Rückfrage ab, ruft er `cancelled`.
   * `isQuitting`: ob sie gerade endet (für die Erweiterungs-Entwicklung, erweiterungen/32).
   */
  quit(): { request(cancelled: () => void): void; isQuitting(): boolean; isAsking(): boolean }
  /** Minimaps Datenordner für die Werkzeuge „extensions“ (agenten-zugriff/65). */
  dataFolder?: DataFolder | undefined
}

/**
 * Für `compose.ts`: die Teile der App (Adapter, Kern-Verbindung) und der Ablauf zum Beenden zu den übrigen Optionen,
 * damit der Zusammenbau eine Zeile braucht.
 */
export const hostOf = (
  app: {
    readonly extensionHost?: ExtensionHostAppParts | undefined
    readonly coreConnection?: CoreConnectionIpc | undefined
    readonly files?: KnowsDataFolder | undefined
  },
  quit: Options['quit'],
  needs: Omit<Options, 'parts' | 'core' | 'quit' | 'dataFolder'>
) =>
  extensionHostParts({
    ...needs,
    parts: app.extensionHost,
    core: app.coreConnection,
    dataFolder: app.files?.dataFolder,
    quit
  })

/** Die Aufsicht mit den Routen dazu, der Start nach den Routen und der Neustart als Schritt beim Beenden. */
export function extensionHostParts(options: Options): Disposable &
  Shutdown & {
    listPlugins(root: AbsolutePath): Promise<PluginList>
    host: ExtensionHost & HostRoutes
    /**
     * Was die Routen bekommen: die Aufsicht, die Regeln der Werkzeuge „extensions“, der Client der API v1 für die
     * Kern-Erweiterungen (`coreApi`, erweiterungen/19) und ob die App gerade endet.
     */
    routes: {
      extensionHost: ExtensionHost & HostRoutes
      extensionToolAnswers: ExtensionToolAnswers
      coreApi: CoreApiClient
      quitting(): boolean
    }
    /** Die Werkzeuge „extensions“ im Prozess für die Schleife von Ollama (ollama-integration/10). */
    inProcess: ExtensionToolCalls | undefined
    /** Die Befehle der Nutzer-Erweiterungen für das App-Menü (erweiterungen/28). */
    userMenu: UserMenu
    waitingForTrust(): Promise<boolean>
    start(): void
    /** Ein Neustart ist vorgemerkt: Das Beenden gilt dann nur ihm (sandbox-projekt/09). */
    restarting(): boolean
    /** Die letzte Öffnung der Umgebung `root` ist beendet. */
    closed(root: AbsolutePath): void
  } {
  const { parts, router, settings, userExtensions, core } = options
  const build = options.appFiles.info().version
  const boot = () => ({ host: { id: options.platform.id }, language: options.language.chosenLanguage() })
  let coreServed: Disposable | undefined
  /**
   * Die Verbindung der Kern-Erweiterungen (erweiterungen/19): eigenes `serve` ohne `opened` (die Aufsicht hält sie nie
   * für den Host), erst bei ihrer ersten Anfrage, auch im abgesicherten Start.
   */
  function connectCore() {
    if (!core) return Promise.resolve({ reason: 'closed' as const })
    coreServed ??= router.serve(core, { build, boot: boot(), scopes: options.scopes })
    return core.connect(build)
  }
  const coreApi = coreApiClient(connectCore, boot)
  const switchEvents = createExtensionSwitchEvents({
    events: options.events,
    settings,
    isCore: (id) => corePlugins.some((plugin) => plugin.id === id),
    environmentOf: userExtensions.environmentOf
  })
  const isOff = (id: string) => isSwitchedOff(id, corePlugins, settings.get('pluginSwitches'))
  /** Gilt die Instanz in der Umgebung, ohne für das ganze Profil: aus den Nutzerdaten überall, aus einem Ordner nur dort? */
  function appliesIn(part: Pick<MainPart, 'id' | 'key'>, environment: string | undefined): boolean {
    const root = userExtensions.environmentOf(part.key)
    if (part.key !== part.id && root !== environment) return false
    return userExtensions.keyOf(part.id, root) === part.key
  }
  const plugins = createPluginService(
    (part, lifecycle) => {
      // Profilweite Instanzen gelten auch für die Startseite ohne Ordner.
      if (part.key === part.id) return options.broadcast(userContract.lifecycle, { key: part.key, lifecycle })
      for (const { page, environment } of options.registry.environmentPages()) {
        if (appliesIn(part, environment.path)) publish(page, userContract.lifecycle, { key: part.key, lifecycle })
      }
    },
    () => {
      if (initial) void host.refresh()
    },
    (rows) => options.broadcast(contract.pluginLifecycleChanged, rows)
  )
  const host: ExtensionHost = createExtensionHost({
    runtime: parts ? options.runtime : undefined,
    start: () => (parts ? parts.ipc.start(build) : { dispose() {}, onExit() {} }),
    parts: async () => (parts ? userExtensions.mainParts() : []),
    isOff,
    safeMode: parts?.safeMode ?? false,
    // Nur verfügbare Haupt-Teile erfüllen eine Abhängigkeit (auch bei verzögertem Startfehler).
    core: plugins.read.core,
    environmentOf: userExtensions.environmentOf,
    mayIntercept: appliesIn,
    environmentOpen(key) {
      const open = options.openEnvironments()
      const root = userExtensions.environmentOf(key)
      return root ? open.some((folder) => folder === root) : open.length > 0
    },
    // Die Fenster hören auf `extension.disabled` (architecture/135); kein eigener Kanal daneben. Das Menü baut neu.
    notify: (key, reason) => {
      switchEvents.failed(key, reason)
      userMenu.changed()
    },
    log: options.log
  })
  const diagnostics = bindExtensionDiagnostics(host, options.diagnostics, {
    environmentOf: userExtensions.environmentOf,
    keyOf: userExtensions.keyOf,
    isOff
  })
  const userMenu = createUserMenu({
    extensions: userExtensions,
    failures: () => host.failures(),
    settings,
    host: options.platform.id
  })
  const observed = host.onParts(plugins.reports.parts)
  const status = createExtensionStatus(host, options.broadcast)
  const { capabilities, operations } = options
  // Der Schalter gilt sofort, noch vor dem Abgleich des Hosts.
  const callers = hostCallers({
    host,
    operations,
    appliesIn: (part, environment) => !isOff(part.id) && appliesIn(part, environment)
  })
  // Geht die Ausnahme von der Vertrauensfrage an oder aus, gilt das sofort, ohne Neustart (erweiterungen/32).
  const exemption = capabilities?.onChange('trust-exemption', () => {
    userExtensions.exemptionChanged()
    void host.refresh()
    // Was auch ohne die Ausnahme vertraut ist oder jetzt unter sie fällt, auch ohne Fenster (erweiterungen/97).
    if (initial) void userExtensions.list().then(() => host.refresh())
  })
  const offered =
    options.capabilities &&
    hostCapabilities({
      capabilities: options.capabilities,
      host,
      keyOf: userExtensions.keyOf,
      shownManifests: userExtensions.shownManifests,
      // Die Folge des Registers wie im Fenster (Nutzerdaten, dann Ordner), nicht die Startfolge des Hosts.
      order: () => userExtensions.readyManifests().map(({ id }) => id),
      log: options.log
    })
  const tools = createExtensionToolAnswers({
    userFolder: options.appFiles.file('extensions'),
    extensions: userExtensions,
    supervisor: host,
    // Den Entwicklungsordner wählt der Nutzer im Entwicklermodus (erweiterungen/13); nur solange die
    // Erweiterungs-Entwicklung läuft (Fähigkeit `trust-exemption`, erweiterungen/32).
    developmentFolder: capabilities ? developmentFolderOf(capabilities) : () => undefined,
    running: () => capabilities?.get('trust-exemption') !== undefined,
    reloaded: (id) => {
      switchEvents.reloaded(id)
      userMenu.changed()
    },
    platform: pathPlatformFor(options.platform.id)
  })
  const template = options.appFiles.bundled('packages', 'extension-api', 'template')
  const platform = pathPlatformFor(options.platform.id)
  const { dataFolder } = options
  const inProcess = parts?.inProcess?.(
    extensionToolsServed({ tools, registry: options.registry, platform, template, dataFolder })
  )
  const httpServer = parts?.httpServer
  const overHttp =
    httpServer &&
    serveExtensionToolsOverHttp({
      server: (served) => httpServer(served),
      endpoint: options.mcpEndpoint,
      settings,
      tools,
      registry: options.registry,
      platform,
      template,
      dataFolder
    })
  let served: Disposable | undefined
  // Über den Katalog statt an den Einstellungen; ein Fehlschlag der Aufsicht gleicht sie selbst ab.
  const switched = [
    options.localEvents.on('extension.enabled', () => void host.refresh()),
    options.localEvents.on('extension.disabled', () => void host.refresh(), { where: { reason: 'switched-off' } })
  ]
  // Sind auf einmal alle Nutzer-Erweiterungen aus (Einstellung unlesbar, app-rahmen/133), nennt kein Ereignis jede einzeln.
  const allOff = () => settings.get('pluginSwitches')[USER_EXTENSIONS] === 'off'
  let wereAllOff = allOff()
  const stopWatching = settings.onSet((key) => {
    if (key !== 'pluginSwitches' || allOff() === wereAllOff) return
    wereAllOff = allOff()
    void host.refresh()
  })
  const unsubscribe = () => [...switched, stopWatching].forEach((off) => off())
  const unwatchSlow = options.liveEvents.onSlowConsumer((connection, cursor) => {
    // Die Kern-Verbindung hat dieselbe Art, wird aber nie getrennt; sie zählt nie für den Host.
    if (connection.kind === 'extension-host' && !connection.core) host.slowConsumer(cursor)
  })
  let relaunch: boolean | undefined
  // Die erste Pflichtprüfung wartet auch auf die Ermittlung der installierten Erweiterungen.
  let waiting: Promise<boolean> | undefined
  function firstList() {
    return (waiting ??= parts
      ? userExtensions
          .list()
          .then((items) => items.some((item) => item.place === 'user' && item.state.kind === 'untrusted'))
      : Promise.resolve(false))
  }
  let initial: Promise<void> | undefined
  function checksReady() {
    return (initial ??= parts ? firstList().then(() => host.refresh()) : Promise.resolve())
  }
  const routed: ExtensionHost & HostRoutes = {
    checksReady,
    ...host,
    coreAvailable: plugins.reports.core,
    coreLifecycle: plugins.read.coreLifecycle,
    lifecycleOf: plugins.read.lifecycle,
    activated(key, sender) {
      if (host.isCurrent(sender)) plugins.reports.activated(key)
    },
    diagnostic: diagnostics.receive,
    status: (key, word) => status.set(key, word),
    statusOf: (key) => status.wordOf(key),
    restart(safeMode) {
      const quit = options.quit()
      const quitting = quit.isQuitting()
      if (relaunch !== undefined || quit.isAsking() || quitting) {
        const page = options.registry.focusedPage()
        const text = messages().extensions.safeMode
        const notice = { message: quitting ? text.quitting : text.restartBlocked, calm: true } as const
        if (page) publish(page, contract.notice, notice)
        else options.broadcast(contract.notice, notice)
        return
      }
      relaunch = safeMode
      // Bricht der Nutzer das Beenden ab, gilt der Neustart nicht mehr: Ein späteres Beenden endet einfach.
      quit.request(() => (relaunch = undefined))
    }
  }
  return {
    async listPlugins(root) {
      const listed = await userExtensions.list(root, { inspect: true })
      return pluginList(plugins.read, listed, settings.get('pluginSwitches'), host.failures())
    },
    waitingForTrust: () => firstList().catch(() => false),
    host: routed,
    routes: {
      extensionHost: routed,
      extensionToolAnswers: tools,
      coreApi,
      quitting: () => options.quit().isQuitting()
    },
    inProcess,
    userMenu,
    start() {
      if (!parts) return
      served = router.serve(parts.ipc, {
        build,
        boot: boot(),
        scopes: options.scopes,
        opened: (sender) => {
          host.opened(sender)
          diagnostics.opened(sender)
        }
      })
      // Nur den Hintergrundstart protokollieren. Pflichtprüfungen erhalten weiter die abgelehnte Zusage.
      void checksReady().catch((error: unknown) => options.log.error('extensions.start', error))
    },
    closed(root) {
      userExtensions.release(root)
      void host.refresh()
    },
    restarting: () => relaunch !== undefined,
    name: 'extensions.relaunch',
    shutdown() {
      if (relaunch !== undefined) parts?.relaunch(relaunch)
    },
    dispose() {
      diagnostics.dispose()
      userMenu.dispose()
      observed.dispose()
      status.dispose()
      offered?.dispose()
      callers.dispose()
      exemption?.dispose()
      switchEvents.dispose()
      overHttp?.dispose()
      unsubscribe()
      unwatchSlow()
      served?.dispose()
      coreServed?.dispose()
      host.dispose()
    }
  }
}
