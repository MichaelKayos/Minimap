import { coreFields } from './core-fields'
/**
 * Der Haupt-Teil einer Kern-Erweiterung (erweiterungen/03, Architektur §2, Spike 02; Form aus erweiterungen/19).
 * `provides` baut ihre Dienste aus dem Kontextobjekt (`./core-context.ts`: `{ api, own, closes, used, core }`),
 * `routes` meldet je Bereich des Vertrags der Erweiterung ihre Handler mit `router.area` an und liefert je Bereich ein
 * `Disposable`; fehlt ein Bereich in der Rückgabe, scheitert die Typprüfung, fehlt ein Handler im Bereich, scheitert
 * sie in `router.area`. `contributes` ist ein Satz von Funktionen mit `own` als erstem Argument: Welche Beiträge sie
 * bietet, steht ohne Code fest (Q17). `Core` nennt, was der Teil aus dem Zusammenbau braucht (`core`, intern);
 * `switchMainPlugins` verlangt die Schnittmenge aller `Core` der Liste, `routeAll` prüft so beim Übersetzen, dass es
 * alles gibt.
 *
 * Nennen die Daten eine Haupt-Fähigkeit (`capabilities`, erweiterungen/26), verlangt `defineMainPlugin` ihre Umsetzung
 * unter `capabilities`, als Funktion von `own`; angemeldet wird sie als Stellvertreter, der beim ersten Aufruf startet.
 *
 * Jeder Teil läuft in einem eigenen Kind-`Scope`: Abschalten (`dispose`) gibt frei, was er angemeldet hat (Q11).
 */
import type { ImplOf, MainCapabilityName } from '../../../shared/capabilities'
import type { Plugin } from '../../../shared/plugins/define'
import { localInterceptor, type Interceptors } from '../../workflows'
import type { FailureReason } from '../../../shared/plugins/failure'
import { Scope, type ParentScope } from '../../lifecycle'
import type { Disposable } from '../../ports/disposable'
import type { Logger } from '../../ports/logger'
import type { OwnEventSink } from '../../page/event-sink'
import type { AppRouter } from '../sender'
import type { MainContributions } from './contributions'
import { lazyOperations, type OperationFactory, type OperationsOn, type OperationsPart } from './core-operations'
import type { ContributedOperations } from '../../agent-api'
import {
  capabilityStandIn,
  lazyContributions,
  proxyRoutes,
  recordingRouter,
  routedChannels,
  type Contributes,
  type IdleContributions
} from './core-activation'
import {
  coreContext,
  type CoreApiClient,
  type CoreContext,
  type PluginScope,
  type PluginWorkflows
} from './core-context'

export type { PluginScope } from './core-context'
import { scopedActivity } from './scoped-activity'
import { publishPluginEvent } from './plugin-events'
import { scopedEvents, type PluginEventFeed } from './plugin-scope-events'

/** Die Erweiterungen, die `P` in seinen Daten nutzt (`uses`). */
type UsesOf<P extends Plugin> = NonNullable<P['uses']>[number]

/** Was ein Haupt-Teil bietet; ein Nutzer nennt den Teil selbst und bekommt so den Typ (Q22). */
export type AnyMainPlugin<Provided = unknown> = MainPlugin<Plugin, never, Provided, unknown>

/** Je genutzter Erweiterung ihr Dienst. */
type UsedOf<U> = { readonly [K in keyof U]: U[K] extends AnyMainPlugin<infer Provided> ? Provided : never }

/** Was ein Haupt-Teil von sich selbst und den genutzten Erweiterungen bekommt. */
interface Own<Provided, U> {
  readonly provided: Provided
  readonly used: UsedOf<U>
}

/** Ohne Dienst und ohne genutzte Erweiterung darf `own` fehlen (Systemmonitor). */
type OwnArgs<Provided, U> = [Provided] extends [undefined]
  ? [keyof U] extends [never]
    ? [own?: Own<Provided, U>]
    : [own: Own<Provided, U>]
  : [own: Own<Provided, U>]

/** Die Umsetzung einer Fähigkeit aus `own`; als Methode, damit ein Teil mit eigenem `own` in die Liste aller passt. */
type CapabilityFactory<O, N extends MainCapabilityName> = { bivariant(own: O): ImplOf<N, 'main'> }['bivariant']

/** Die Haupt-Fähigkeiten, die die Daten nennen. */
type MainOffered<P extends Plugin> = Extract<NonNullable<P['capabilities']>[number], MainCapabilityName>

/** Nennen die Daten Haupt-Fähigkeiten, ist ihre Umsetzung Pflicht; sonst gibt es keine. */
type OfferedPart<P extends Plugin, O> = [MainOffered<P>] extends [never]
  ? { readonly capabilities?: never }
  : { readonly capabilities: { readonly [N in MainOffered<P>]: CapabilityFactory<O, N> } }

/** Antworten vor dem Start: für `ownSessions` und je Fähigkeit für einzelne Methoden (`beforeStart`). */
type Idle<Core> = {
  readonly [K in keyof IdleContributions]?: (core: Core) => ReturnType<NonNullable<IdleContributions[K]>>
} & { readonly [N in MainCapabilityName]?: (core: Core) => Partial<ImplOf<N, 'main'>> }

interface MainPlugin<P extends Plugin, Core, Provided, U> {
  readonly plugin: P
  readonly fields?: Parameters<typeof coreFields>[1]
  /**
   * Je Erweiterung aus `uses` der Daten ihr Haupt-Teil (Q22): Ihr Dienst kommt typisiert als `used`, gestartet
   * wird sie vorher. Zwei Teile, die sich gegenseitig nennen, übersetzen nicht (ein Kreis ohne Typ).
   */
  readonly uses?: U
  /**
   * Baut die Dienste der Erweiterung beim ersten Gebrauch, nach denen aus `uses` und vor ihren Routen. Was
   * `context.own` bekommt, endet mit der Erweiterung, auch beim Abschalten (Q11).
   */
  provides?(context: CoreContext<Core, UsedOf<U>, P>): Provided
  /** Gerufen beim ersten Gebrauch mit einem Router, der die Handler aufzeichnet (`./core-activation.ts`). */
  routes(
    router: AppRouter,
    context: CoreContext<Core, UsedOf<U>, P>,
    ...own: OwnArgs<Provided, U>
  ): { readonly [A in keyof P['contract']]: Disposable }
  /** Beiträge zu Beenden, Hintergrund, Sessions, offenen Ordnern und Tray (`./contributions.ts`), je Beitrag mit `own`. */
  readonly contributes?: Contributes<Own<Provided, U>>
  /** Je Haupt-Fähigkeit aus den Daten ihre Umsetzung (erweiterungen/26). */
  readonly capabilities?: { readonly [N in MainCapabilityName]?: CapabilityFactory<Own<Provided, U>, N> }
  /**
   * Antworten vor dem Start aus den Teilen des Kerns, ohne zu starten (`./core-activation.ts`, erweiterungen/19 und
   * 26): eine Regel für Beiträge und Fähigkeiten.
   */
  readonly idle?: Idle<Core>
  /** Je Operation der Agenten-API aus den Daten ihr Handler (agenten-zugriff/24, `./core-operations.ts`). */
  readonly operations?: OperationFactory<Own<Provided, U>>
  /** Für welche Umgebung ihre Operationen an sind; ohne für jede, solange sie läuft. */
  readonly operationsOn?: OperationsOn<Core>
}

export function defineMainPlugin<
  P extends Plugin,
  Core,
  Provided = undefined,
  const U extends { readonly [K in UsesOf<P>]: AnyMainPlugin } = { readonly [K in UsesOf<P>]: AnyMainPlugin }
>(
  plugin: P,
  part: Omit<MainPlugin<P, Core, Provided, U>, 'plugin' | 'capabilities' | 'operations' | 'operationsOn'> &
    OfferedPart<P, Own<Provided, U>> &
    OperationsPart<P, Own<Provided, U>, Core>
): MainPlugin<P, Core, Provided, U> {
  return { plugin, ...part }
}

/**
 * Je Erweiterung der Liste ihr Haupt-Teil unter ihrer `id` (erweiterungen/19, `../../../shared/plugins/parts-by-id.ts`);
 * die Folge gibt die Liste (`inPluginOrder`), was er braucht, prüft `switchMainPlugins`.
 */
export type MainPartsById<L extends readonly Plugin[]> = {
  readonly [P in L[number] as P['id']]: MainPlugin<P, never, unknown, unknown>
}

type Intersect<U> = (U extends unknown ? (x: U) => void : never) extends (x: infer I) => void ? I : never

/** Was ein Teil braucht; braucht er nichts (`unknown`), nichts: Sonst schluckte die Vereinigung alle anderen. */
type PartsOfOne<T> =
  T extends MainPlugin<Plugin, infer Core, unknown, unknown>
    ? unknown extends Core
      ? Record<never, never>
      : Core
    : never

/** Was alle Haupt-Teile der Liste zusammen brauchen; aus einer leeren Liste nichts. */
export type PartsOf<L extends readonly AnyMainPlugin[]> = [L[number]] extends [never]
  ? unknown
  : Intersect<{ [I in keyof L]: PartsOfOne<L[I]> }[number]>

/**
 * Die Ports aller Haupt-Teile der Liste (`core.ports`): Ein Port, den nur eine Erweiterung braucht, steht in ihrem
 * `Core` unter `ports`; der Zusammenbau reicht das Bündel aus `AppParts.pluginPorts` durch, ohne es zu kennen.
 * Kommt ein Port hinzu, ändern sich der Eintrag der Erweiterung und die Adapter (`app/host-parts.ts`), nicht
 * `routes/all.ts` und `app/compose.ts` (erweiterungen/05).
 */
export type PortsOf<L extends readonly AnyMainPlugin[]> =
  PartsOf<L> extends { ports: infer Ports } ? Ports : Record<never, never>

/** Wohin die Beiträge der Erweiterungen gehen (`createPluginContributions`). */
type ContributionSink = { add(id: string, contributions: MainContributions): Disposable }

/** Wohin die Umsetzungen der Fähigkeiten gehen (`createCapabilities`, erweiterungen/26). */
type CapabilitySink = {
  add<N extends MainCapabilityName>(id: string, name: N, impl: ImplOf<N, 'main'>): Disposable
}

export interface StartOptions {
  trackActivity?: import('../../../shared/registration').TrackActivity | undefined
  parent?: ParentScope | undefined
  contributions?: ContributionSink | undefined
  capabilities?: CapabilitySink | undefined
  /** Wohin die Operationen der Agenten-API gehen (agenten-zugriff/24). */
  operations?: Pick<ContributedOperations, 'add'> | undefined
  /** Ein Start beim ersten Gebrauch schlug fehl (erweiterungen/19): Der Schalter gleicht ab. */
  onActivated?: ((id: string, scope: Scope) => void) | undefined
  onFailed?: ((id: string, failure: FailureReason, scope: Scope) => void) | undefined
  /** Der Client der API v1 der Kern-Erweiterungen (`context.api`, erweiterungen/19); ohne scheitert erst der Zugriff. */
  coreApi?: CoreApiClient | undefined
  /** Wohin die Ereignisse der Erweiterungen gehen (architecture/123); ohne ihn meldet keine etwas. */
  events?: Pick<OwnEventSink, 'publishPlugin'> | undefined
  /** Woher die Haupt-Teile Ereignisse lesen (architecture/124); ohne ihn bekommen sie keine. */
  feed?: PluginEventFeed | undefined
  /** Wo Eingreifer sich anmelden (architecture/136); ohne sie meldet `intercept` nichts an. */
  interceptors?: Interceptors | undefined
}

/** Angemeldet mit seinem Bereich; gestartet wird beim ersten Gebrauch (`./core-activation.ts`). */
type StartResult = { ok: true; scope: Scope } | { ok: false; failure: FailureReason }

/** Was ein Start beim ersten Gebrauch ergibt: die echten Handler je Kanal und was die Beiträge bekommen. */
interface Activated {
  readonly handlers: ReadonlyMap<string, (input: unknown, sender: never) => unknown>
  readonly own: Own<unknown, Readonly<Record<string, unknown>>>
}

/**
 * Meldet einzelne Haupt-Teile der Liste an, jeden in einem eigenen Kind-`Scope`, und startet sie beim ersten Gebrauch
 * (erweiterungen/19): Bis dahin stehen nur Stellvertreter ihrer Bereiche und ihrer Beiträge. Beim Start erst, was sie
 * nutzt (`uses`), dann ihre Dienste (`provides`), dann ihre Routen, dann ihre Beiträge. Je Erweiterung (`id`) ihr
 * Bereich; er endet mit `parent` oder vorher für sich, wenn sie abgeschaltet wird. Wirft ihr Start, endet ihr Bereich,
 * die auslösende Anfrage bekommt `not-running`, und `onFailed` meldet `load-failed`. `closing` sagt, ob noch etwas von
 * ihr schließt.
 */
export function mainPluginStarter<L extends readonly AnyMainPlugin[]>(
  list: L,
  router: AppRouter,
  parts: PartsOf<L>,
  log: Pick<Logger, 'error'>,
  {
    parent,
    contributions,
    capabilities,
    operations,
    onFailed,
    onActivated,
    coreApi,
    events,
    feed,
    interceptors,
    trackActivity
  }: StartOptions = {}
) {
  // Je Teil mit seinen eigenen Typen; hier zählt nur, dass `parts` allen genügt (geprüft an der Signatur).
  type Runnable = MainPlugin<Plugin, PartsOf<L>, unknown, Readonly<Record<string, unknown>>>
  type RunnableOwn = Activated['own']
  const byId = new Map(list.map((part) => [part.plugin.id, part as unknown as Runnable] as const))
  const provided = new Map<string, unknown>()
  /** Je angemeldeter Erweiterung ihr Start; `true`, wenn sie läuft. */
  const activators = new Map<string, () => boolean>()
  const closing = new Map<string, Promise<void>>()

  /** Merkt, was von `id` noch schließt; fertig, nimmt es sich heraus. */
  function track(id: string, done: Promise<void>): void {
    const all: Promise<void> = Promise.all([closing.get(id), done]).then(() => {
      if (closing.get(id) === all) closing.delete(id)
    })
    closing.set(id, all)
  }

  /** Eingreifer der Erweiterung `id`, an ihrem Platz in der Liste; nur erklärte Ebenen, solange ihr Bereich lebt. */
  function workflows(id: string, plugin: Plugin, scope: Scope): PluginWorkflows {
    const rank = list.findIndex((part) => part.plugin.id === id)
    return {
      intercept(level, handler) {
        const declared = plugin.intercepts?.[level]
        if (!declared || !interceptors || !scope.alive) return { dispose: () => undefined }
        const entry = { id, level, reasons: declared.reasons }
        const local = localInterceptor(entry, (step) => handler(step as Parameters<typeof handler>[0]))
        return scope.own(interceptors.add(local, rank))
      }
    }
  }

  function pluginScope(id: string, plugin: Plugin, scope: Scope): PluginScope {
    return {
      workflows: workflows(id, plugin, scope),
      observeActivity: scopedActivity(id, scope, trackActivity),
      own: scope.own,
      // An die `id` gebunden: Sie meldet nur ihre eigenen, und nur, solange ihr Bereich lebt.
      publish: (name, payload) =>
        scope.alive && events ? publishPluginEvent(events, id, name, payload) : { reason: 'not-running' },
      events: scopedEvents(scope, feed),
      closes(resource) {
        scope.own({
          dispose: () =>
            track(
              id,
              resource.close().catch((error: unknown) => log.error(`Erweiterung ${id} schließen`, error))
            )
        })
        return resource
      }
    }
  }

  /** Die Antworten des Teils vor seinem Start, mit den Teilen des Kerns. */
  function idleOf(part: Runnable): IdleContributions {
    const sessions = part.idle?.ownSessions
    return sessions ? { ownSessions: () => sessions(coreFields(parts, part.fields)) } : {}
  }

  /** Je Haupt-Fähigkeit der Daten mit Umsetzung ihr Stellvertreter, der beim ersten Aufruf startet. */
  function standIns(part: Runnable, started: () => RunnableOwn | undefined, activate: () => RunnableOwn | undefined) {
    const names = (part.plugin.capabilities ?? []).filter(
      (name): name is MainCapabilityName => part.capabilities?.[name as MainCapabilityName] !== undefined
    )
    return names.map((name) => (id: string, sink: CapabilitySink) => {
      const make = part.capabilities?.[name] as CapabilityFactory<RunnableOwn, typeof name>
      const idle = part.idle?.[name]
      return sink.add(
        id,
        name,
        capabilityStandIn(name, started, activate, make, () => idle?.(coreFields(parts, part.fields)))
      )
    })
  }

  /** Startet den Teil: erst, was er nutzt, dann Dienste und Routen (aufgezeichnet) mit seinem Kontextobjekt. */
  function run(id: string, part: Runnable, scope: Scope): Activated {
    const uses = part.plugin.uses ?? []
    for (const name of uses) if (!activators.get(name)?.()) throw new Error(`Erweiterung ${name} läuft nicht`)
    const used: Readonly<Record<string, unknown>> = Object.fromEntries(uses.map((name) => [name, provided.get(name)]))
    const context = coreContext({
      id,
      uses,
      client: coreApi,
      scope: pluginScope(id, part.plugin, scope),
      used: used as never,
      core: coreFields(parts, part.fields)
    })
    const own = { provided: part.provides?.(context), used: used as never }
    provided.set(id, own.provided)
    const recording = recordingRouter(routedChannels(part.plugin.contract))
    for (const area of Object.values<Disposable>(
      part.routes(recording.router, context, ...([own] as OwnArgs<unknown, Readonly<Record<string, unknown>>>))
    ))
      scope.own(area)
    return { handlers: recording.handlers, own }
  }

  return {
    plugins: list.map(({ plugin }): Plugin => plugin),
    start(id: string): StartResult | undefined {
      const part = byId.get(id)
      if (!part) return undefined
      const scope = new Scope(log, `Erweiterung ${id}`, parent)
      // Der Zustand gehört diesem Bereich: Aus und wieder an startet neu.
      let state: 'idle' | 'starting' | 'failed' | Activated = 'idle'
      const activate = (): Activated | undefined => {
        if (!scope.alive) return undefined
        if (state === 'idle') {
          state = 'starting'
          try {
            state = run(id, part, scope)
            if (scope.alive) onActivated?.(id, scope)
          } catch (error) {
            log.error(`Erweiterung ${id} starten`, error)
            state = 'failed'
            provided.delete(id)
            scope.dispose()
            // Nach der laufenden Anfrage: Der Schalter gleicht ab, ohne in ihr zu enden.
            queueMicrotask(() => onFailed?.(id, 'load-failed', scope))
          }
        }
        return typeof state === 'object' ? state : undefined
      }
      const activator = () => activate() !== undefined
      activators.set(id, activator)
      scope.own({ dispose: () => void (activators.get(id) === activator && activators.delete(id)) })
      for (const area of proxyRoutes(router, part.plugin.contract, () => activate()?.handlers)) scope.own(area)
      const started = () => (typeof state === 'object' ? state.own : undefined)
      if (part.contributes && contributions)
        scope.own(
          contributions.add(
            id,
            lazyContributions(part.contributes, started, () => activate()?.own, idleOf(part))
          )
        )
      if (capabilities)
        for (const offer of standIns(part, started, () => activate()?.own)) scope.own(offer(id, capabilities))
      if (operations) {
        // Jede meldet sich an, auch ohne eigene Operationen: Nur wer hier steht, darf das Tor rufen (agenten-zugriff/48).
        const extension = { id, calls: part.plugin.calls ?? [] }
        scope.own(
          operations.add(
            part.operations
              ? lazyOperations({
                  extension,
                  operations: part.plugin.operations ?? [],
                  make: part.operations,
                  activate: () => activate()?.own,
                  on: part.operationsOn,
                  core: () => coreFields(parts, part.fields)
                })
              : { extension, handlers: {} }
          )
        )
      }
      // Wer in Workflows eingreift (architecture/136), startet gleich: Der Eingreifer muss vor dem ersten Lauf stehen,
      // und kein Gebrauch im Fenster fragt ihn vorher.
      if (Object.keys(part.plugin.intercepts ?? {}).length > 0) activate()
      return { ok: true, scope }
    },
    /** Was von `id` beim letzten Abschalten noch schließt; nichts mehr: `undefined`. */
    closing: (id: string): Promise<void> | undefined => closing.get(id)
  }
}
