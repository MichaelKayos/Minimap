/**
 * Der Erweiterungs-Host-Prozess im Zusammenbau (erweiterungen/12, Q12, Q23, ADR 0024): der Adapter
 * (`extensionHostIpc`, aus `AppParts.extensionHost`), die Aufsicht (`createExtensionHost`) und `router.serve` mit
 * demselben Build für Kern und Host. Hier statt in `compose.ts`, damit der Zusammenbau nur wenige Zeilen braucht.
 *
 * - `start` (nach den Routen) nimmt Verbindungen an und liest die Nutzerdaten; der Host startet, sobald der Lader
 *   Haupt-Teile kennt, und gleicht ab, wenn sich der Schalter `disabledPlugins` ändert. Ohne `AppParts.extensionHost`
 *   (Tests) startet nie einer.
 * - Die Werkzeuge „extensions“ für Agenten (erweiterungen/17): ihr Gateway fragt Lader und Aufsicht; nach dem Start
 *   bekommen gespeicherte Grants die Pipe dieses Laufs (`resume`). `reload` und `status` gelten für die Erweiterung, deren
 *   Ordner der Entwicklungsordner des Entwicklermodus ist (erweiterungen/13); nach `reload` erfahren es die Fenster (`user-extensions.reloaded`).
 * - Schließt das letzte Fenster einer Umgebung (`closed`), vergisst der Lader ihren Ordner, und der Host gleicht ab:
 *   Haupt-Teile aus diesem Ordner enden. Der Host startet nur neu, wenn sich die Menge der Haupt-Teile ändert.
 * - Neu starten (Q23): Der Neustart ist ein Schritt beim Beenden (`Shutdown`), damit er nur kommt, wenn die App über
 *   den Ablauf zum Beenden wirklich endet (Rückfrage bei laufenden Sessions).
 */
import type { AbsolutePath } from '../../shared/brands'
import { userExtensions as userExtensionsContract } from '../../shared/contract/user-extensions'
import { idOfInstance } from '../../shared/extension-api/discover'
import type { HostInfo } from '../../shared/host'
import { corePlugins } from '../../shared/plugins'
import { switchedOrder } from '../../shared/plugins/order'
import { pathPlatformFor } from '../../shared/path-containment'
import type { AppFiles } from '../host'
import type { AppLanguage } from '../i18n'
import type { ExtensionHostIpc } from '../adapters/electron/extension-host-port'
import { createExtensionHost, type ExtensionHost } from '../ipc/plugins/extension-host'
import { createExtensionSwitchEvents } from '../ipc/plugins/extension-switch-events'
import { createExtensionTools, type ExtensionTools } from '../ipc/plugins/extension-tools'
import type { UserExtensions } from '../ipc/plugins/user-extensions'
import type { HostRoutes } from '../ipc/routes/user-extensions'
import type { AppRouter } from '../ipc/sender'
import type { McpEndpoint } from '../mcp-endpoint'
import type { LiveEvents } from '../page/event-sink'
import type { Broadcast } from '../page/publish'
import type { ConnectionScopes } from '../page/connection-scope'
import type { AppData } from '../ports/app-data'
import type { Disposable } from '../ports/disposable'
import type { EventSink } from '../ports/event-sink'
import type { ExtensionToolsHttpParts, McpToolServer } from '../ports/mcp-endpoint'
import type { ExtensionToolCalls } from '../ports/local-tools'
import type { Logger } from '../ports/logger'
import type { StudioToolHost } from '../ports/studio-tool'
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
  /** Pipe und Dateien der Werkzeuge „extensions“ (erweiterungen/17); ohne bekommt keine Session den Server. */
  tools?(appFiles: Pick<AppFiles, 'file' | 'info' | 'bundled'>): StudioToolHost
  /** Der Server „extensions“ am MCP-Endpunkt (mcp-server/04); ohne hängt unter `/mcp/extensions` nichts. */
  httpServer?(parts: ExtensionToolsHttpParts): McpToolServer
  /** Dieselben Werkzeuge im Prozess für die Schleife von Ollama (ollama-integration/10); ohne bietet sie keine an. */
  inProcess?(parts: ExtensionToolsHttpParts): ExtensionToolCalls
}

interface Options {
  parts: ExtensionHostAppParts | undefined
  router: AppRouter
  /** Kern und Host nennen denselben Build: die Version der App. */
  appFiles: Pick<AppFiles, 'info' | 'file' | 'bundled'>
  /** Die Grants der Werkzeuge „extensions“ (`extension-tools.json`). */
  appData: Pick<AppData, 'read' | 'setKey'>
  /** Mit der Sprache, was der Host mit `welcome` bekommt (`Boot`); gelesen beim Start, wenn sie feststeht. */
  platform: Pick<HostInfo, 'id'>
  language: Pick<AppLanguage, 'chosenLanguage'>
  scopes: Pick<ConnectionScopes, 'endScopeOf'>
  userExtensions: Pick<
    UserExtensions,
    'list' | 'mainParts' | 'readyManifests' | 'release' | 'development' | 'environmentOf'
  >
  settings: Pick<Settings, 'get' | 'onSet'>
  /** Trennt der Kern den Host wegen `slow-consumer`, erfährt die Aufsicht den Cursor zum Nachlesen (ADR 0027). */
  liveEvents: Pick<LiveEvents, 'onSlowConsumer'>
  /** Der Sink: Erweiterung an oder aus (erweiterungen/20, `extension-switch-events.ts`). */
  events: Pick<EventSink, 'publish'>
  broadcast: Broadcast
  log: Pick<Logger, 'error' | 'info'>
  /** Der MCP-Endpunkt: Die Werkzeuge „extensions“ hängen sich unter `/mcp/extensions` ein (mcp-server/04). */
  mcpEndpoint: Pick<McpEndpoint, 'mount'>
  /** Welche Umgebungen offen sind: Nur deren Ordner zählen am Endpunkt (Q18). */
  registry: Pick<WindowRegistry, 'environmentPages'>
  /** Der Ablauf zum Beenden (`quitFlow`): `request` beendet die App; bricht die Rückfrage ab, ruft er `cancelled`. */
  quit(): { request(cancelled: () => void): void }
}

/** Die Aufsicht mit den Routen dazu, der Start nach den Routen und der Neustart als Schritt beim Beenden. */
export function extensionHostParts(options: Options): Disposable &
  Shutdown & {
    host: ExtensionHost & HostRoutes
    /** Was die Routen bekommen: die Aufsicht und die Werkzeuge „extensions“. */
    routes: { extensionHost: ExtensionHost & HostRoutes; extensionTools: ExtensionTools }
    /** Die Werkzeuge „extensions“ im Prozess für die Schleife von Ollama (ollama-integration/10). */
    inProcess: ExtensionToolCalls | undefined
    start(): void
    /** Das letzte Fenster der Umgebung `root` ist zu. */
    closed(root: AbsolutePath): void
  } {
  const { parts, router, settings, userExtensions } = options
  const build = options.appFiles.info().version
  const switchEvents = createExtensionSwitchEvents({
    events: options.events,
    settings,
    isCore: (id) => corePlugins.some((plugin) => plugin.id === id),
    environmentOf: userExtensions.environmentOf
  })
  const host = createExtensionHost({
    start: () => (parts ? parts.ipc.start(build) : { dispose() {}, onExit() {} }),
    parts: async () => (parts ? userExtensions.mainParts() : []),
    disabled: () => settings.get('disabledPlugins'),
    safeMode: parts?.safeMode ?? false,
    // Was eine Nutzer-Erweiterung in `uses` nennen darf: die Kern-Erweiterungen nach dem Schalter (Q22).
    core: () => switchedOrder(corePlugins, settings.get('disabledPlugins')).start,
    notify(key, reason) {
      options.broadcast(userExtensionsContract.disabled, { id: idOfInstance(key), key, reason })
      switchEvents.failed(key, reason)
    },
    log: options.log
  })
  const tools = createExtensionTools({
    host: parts?.tools?.(options.appFiles),
    appData: options.appData,
    userFolder: options.appFiles.file('extensions'),
    extensions: userExtensions,
    supervisor: host,
    // Den Entwicklungsordner wählt der Nutzer im Entwicklermodus (erweiterungen/13); nur solange er an ist.
    developmentFolder: () => userExtensions.development.folder(),
    reloaded: (id) => options.broadcast(userExtensionsContract.reloaded, { id }),
    platform: pathPlatformFor(options.platform.id)
  })
  const template = options.appFiles.bundled('packages', 'extension-api', 'template')
  const platform = pathPlatformFor(options.platform.id)
  const inProcess = parts?.inProcess?.(extensionToolsServed({ tools, registry: options.registry, platform, template }))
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
      template
    })
  let served: Disposable | undefined
  const unsubscribe = settings.onSet((key) => {
    if (key === 'disabledPlugins') void host.refresh()
  })
  const unwatchSlow = options.liveEvents.onSlowConsumer((connection, cursor) => {
    if (connection.kind === 'extension-host') host.slowConsumer(cursor)
  })
  let relaunch: boolean | undefined
  const routed: ExtensionHost & HostRoutes = {
    ...host,
    restart(safeMode) {
      relaunch = safeMode
      // Bricht der Nutzer das Beenden ab, gilt der Neustart nicht mehr: Ein späteres Beenden endet einfach.
      options.quit().request(() => (relaunch = undefined))
    }
  }
  return {
    host: routed,
    routes: { extensionHost: routed, extensionTools: tools },
    inProcess,
    start() {
      if (!parts) return
      const boot = { host: { id: options.platform.id }, language: options.language.chosenLanguage() }
      served = router.serve(parts.ipc, { build, boot, scopes: options.scopes, opened: host.opened })
      void userExtensions.list().then(() => host.refresh())
      void tools.resume()
    },
    closed(root) {
      userExtensions.release(root)
      void host.refresh()
    },
    name: 'extensions.relaunch',
    shutdown() {
      if (relaunch !== undefined) parts?.relaunch(relaunch)
    },
    dispose() {
      switchEvents.dispose()
      overHttp?.dispose()
      tools.dispose()
      unsubscribe()
      unwatchSlow()
      served?.dispose()
      host.dispose()
    }
  }
}
