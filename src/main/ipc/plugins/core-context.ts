/**
 * Das Kontextobjekt eines Kern-Haupt-Teils (erweiterungen/19, Q1, Q12): `{ api, own, closes, used, core }`. `api` ist
 * die API v1 wie bei Nutzer-Erweiterungen (`createExtensionApi`), über die eine Verbindung der Kern-Erweiterungen im
 * Prozess (`adapters/electron/core-connection.ts`): `events.on/since` laufen über denselben Strom und dasselbe Journal
 * wie im Erweiterungs-Host. `core` sind die Teile des Kerns, die die API nicht deckt; `@internal`, nie im Typenpaket,
 * welche Glieder je Erweiterung erlaubt sind, hält `tests/lint/core-glieder.test.ts` fest.
 *
 * Die API entsteht beim ersten Zugriff auf `api`, die Verbindung bei ihrer ersten Anfrage: Wer sie nicht nutzt, kostet
 * nichts. Ihre Abos und Takte enden mit dem Bereich der Erweiterung (Abschalten, Q11).
 */
import { createApi, type Transport } from '../../../shared/contract/client'
import type { FrameConnectResult } from '../../../shared/contract/frame-transport'
import type { Boot } from '../../../shared/contract/frames'
import type { ExtensionApi } from '../../../shared/extension-api/api'
import { createExtensionApi, type ExtensionApiClient, type Repeat } from '../../../shared/extension-api/client'
import type { CoreEventEntry } from '../../../shared/contract/events/define'
import type { InterceptHandler, InterceptLevel } from '../../../shared/extension-api/intercept'
import { ipcError } from '../../../shared/failure'
import { messages } from '../../../shared/i18n/current'
import type { EventsOf, InterceptsOf, Plugin } from '../../../shared/plugins/define'
import type { Scope } from '../../lifecycle'
import type { Disposable } from '../../ports/disposable'
import type { PluginPublishResult } from './plugin-events'
import type { PluginEvents } from './plugin-scope-events'

/** Was nur mit einem `close()` zu Ende geht, etwa ein Journal auf der Platte. */
interface Closable {
  close(): Promise<void>
}

/** Die Nutzlast des Ereignisses `N` der Erweiterung `P`. */
type EventPayloadOf<P extends Plugin, N> =
  Extract<EventsOf<P>, { name: N }> extends CoreEventEntry<string, infer Payload> ? Payload : never

/** Die Ebenen, die `P` unter `intercepts` erklärt. */
type LevelOf<P extends Plugin> = keyof InterceptsOf<P> & InterceptLevel

/** Die Gründe einer Ablehnung, die `P` für die Ebene `L` erklärt. */
type ReasonOf<P extends Plugin, L extends InterceptLevel> = InterceptsOf<P>[L] extends {
  readonly reasons: readonly (infer R extends string)[]
}
  ? R
  : never

/** Eingriffe in Workflows (architecture/136), wie Nutzer-Erweiterungen sie mit `api.workflows` haben. */
export interface PluginWorkflows<P extends Plugin = Plugin> {
  /**
   * Meldet den Handler vor dem Lauf (`run`) oder vor jeder Aufgabe (`task`) an, nur für eine Ebene aus `intercepts`
   * der Daten. Er antwortet mit `{ allow: true }`, `{ allow: true, change }` oder `{ reject }` mit einem erklärten
   * Grund, binnen 5 s; sonst läuft der Schritt nicht. Endet mit dem Bereich der Erweiterung.
   */
  intercept<L extends LevelOf<P>>(level: L, handler: InterceptHandler<L, ReasonOf<P, L>>): Disposable
}

/**
 * Der Bereich der Erweiterung für ihre Dienste: Was `own` bekommt, endet mit ihr. Was `closes` bekommt, schließt
 * mit ihr; eingeschaltet startet sie erst wieder, wenn das fertig ist, sonst öffnete sie es zweimal (erweiterungen/08).
 */
export interface PluginScope<P extends Plugin = Plugin> extends Pick<Scope, 'own'> {
  /** Die Bilanz endet spätestens bei der Abmeldung dieser Instanz. */
  observeActivity?: import('../../../shared/registration').ObserveActivity | undefined
  closes<T extends Closable>(resource: T): T
  /**
   * Meldet ein Ereignis aus `events` der Daten (architecture/123, `./plugin-events.ts`): Zurück kommt seine `id`,
   * oder ein Grund. Endet ihr Bereich, meldet sie nichts mehr (`not-running`).
   */
  publish<N extends EventsOf<P>['name']>(name: N, payload: EventPayloadOf<P, N>): PluginPublishResult
  /**
   * Ereignisse lesen im Prozess (architecture/124): `on` und `once` mit `where`, `since` aus dem Journal, wie
   * `api.events`, nur ohne Verbindung. Abos enden mit dem Bereich der Erweiterung (`./plugin-scope-events.ts`).
   */
  readonly events: PluginEvents
  /** Eingriffe vor Lauf und Aufgabe (architecture/136). */
  readonly workflows: PluginWorkflows<P>
}

/** Was ein Kern-Haupt-Teil in `provides` und `routes` bekommt. */
export interface CoreContext<Core, Used = Record<never, never>, P extends Plugin = Plugin> extends PluginScope<P> {
  /** Die API v1 (Q21), dieselbe wie im Erweiterungs-Host; gebaut beim ersten Zugriff. */
  readonly api: ExtensionApi
  /** Je Erweiterung aus `uses` ihr Dienst (Q22). */
  readonly used: Used
  /** @internal Teile des Kerns, die die API nicht deckt; nur Kern, nie im Typenpaket (Ausnahme von Q8). */
  readonly core: Core
}

/** Woher die API ihren Client nimmt: einer für alle Kern-Erweiterungen, wie im Host. */
export type CoreApiClient = () => ExtensionApiClient

/** Der Takt für `files.poll`: Der Hauptprozess hat kein Fenster, das ihn beendet; das tut `dispose` der API. */
const repeat: Repeat = (tick, ms) => {
  const timer = setInterval(tick, ms)
  return () => clearInterval(timer)
}

/**
 * Ein `Transport`, der erst bei der ersten Anfrage oder Anmeldung verbindet: Die Aktivierung läuft synchron, die
 * Begrüßung (`connectFrames`) nicht. Anmeldungen gehen als `Promise` (wie `Transport.on` es erlaubt), darum wartet
 * `createApi` mit jeder Anfrage, bis sie gelten. `boot` gibt der Kern selbst. Endet die Verbindung vor dem `welcome`,
 * lehnt jede Anfrage ab, statt zu warten.
 */
function deferredTransport(connect: () => Promise<FrameConnectResult>, boot: () => Boot): Transport {
  let session: Promise<Transport> | undefined
  const opened = (): Promise<Transport> =>
    (session ??= connect().then((result) =>
      'reason' in result
        ? Promise.reject(ipcError(new Error(messages().failures.router.connectionClosed)))
        : result.transport
    ))
  return {
    invoke: (channel, input) => opened().then((transport) => transport.invoke(channel, input)),
    send(channel, input) {
      void opened().then(
        (transport) => transport.send(channel, input),
        () => undefined
      )
    },
    on: (channel, listener) => opened().then((transport) => transport.on(channel, listener)),
    get boot() {
      return boot()
    }
  }
}

/** Der eine Client der Kern-Erweiterungen; die Verbindung entsteht mit seiner ersten Anfrage. */
export function coreApiClient(connect: () => Promise<FrameConnectResult>, boot: () => Boot): CoreApiClient {
  let client: ExtensionApiClient | undefined
  return () => (client ??= createApi(deferredTransport(connect, boot)))
}

interface ContextOptions<Core, Used> {
  readonly id: string
  readonly uses: readonly string[]
  /** Ohne Client (Tests ohne Verbindung) scheitert erst der Zugriff auf `api`. */
  readonly client: CoreApiClient | undefined
  readonly scope: PluginScope
  readonly used: Used
  readonly core: Core
}

/** Das Kontextobjekt der Erweiterung `id`; die API endet mit `scope`. */
export function coreContext<Core, Used>(options: ContextOptions<Core, Used>): CoreContext<Core, Used> {
  const { id, uses, client, scope } = options
  let made: ReturnType<typeof createExtensionApi> | undefined
  return {
    get api() {
      if (made) return made.api
      if (!client) throw new Error(`Erweiterung ${id}: keine Verbindung des Kerns`)
      const built = createExtensionApi(client(), { id, uses, settings: {} }, repeat)
      made = built
      scope.own({ dispose: () => built.dispose() })
      return built.api
    },
    own: scope.own,
    observeActivity: scope.observeActivity,
    closes: (resource) => scope.closes(resource),
    publish: scope.publish,
    events: scope.events,
    workflows: scope.workflows,
    used: options.used,
    core: options.core
  }
}
