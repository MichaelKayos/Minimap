/**
 * Der Auflöser zu den Diensten einer Umgebung (Port `ports/environment-services.ts`, agenten-zugriff/54). Ein Dienst
 * entsteht beim ersten Aufruf, gleich ob ein Fenster offen ist, einer mit `fromOpening` schon mit dem Öffnen, und endet
 * mit seiner Umgebung. Was offen ist, sagt allein `EnvironmentOpener.openEnvironments`; der Zusammenbau ruft
 * `environmentOpened`, sobald etwas dazukommt, und `environmentClosed`, sobald etwas davon wegfällt.
 *
 * Schließt eine Umgebung, während ein Aufruf läuft, endet der Dienst sofort, und der Aufruf arbeitet mit dem, den er hat,
 * zu Ende. Öffnet sie gleich wieder, entsteht für den nächsten Aufruf ein neuer.
 */
import type { AbsolutePath } from '../../shared/brands'
import { samePath, type PathPlatform } from '../../shared/path-containment'
import type { Disposable } from '../ports/disposable'
import type {
  EnvironmentServices,
  NoService,
  ServiceCaller,
  ServiceDefinitions,
  ServiceTarget,
  ServiceViewer,
  SharedService
} from '../ports/environment-services'
import type { Logger } from '../ports/logger'

interface EnvironmentServicesParts<Services> {
  services: ServiceDefinitions<Services>
  /** Die offenen Umgebungen, mit Fenster oder ohne. */
  openEnvironments(): readonly AbsolutePath[]
  /** Was an der offenen Umgebung hängt, ohne ein Dienst zu sein (Quellen der Ereignisse): einmal je Umgebung, bis sie schließt. */
  whileOpen?(environment: AbsolutePath): Disposable
  /** Läuft die Erweiterung und ist sie für diese Umgebung an? Ohne Umgebung zählt nur, ob sie läuft. */
  extensionOn(id: string, environment: AbsolutePath | undefined): boolean
  /** Verglichen wird so streng wie im Datei-Port, wie beim Board (`createBoardTickets`). */
  pathPlatform: PathPlatform
  log: Pick<Logger, 'error'>
}

/** Was eine Umgebung hält, solange sie offen ist oder ein Aufruf läuft. */
interface Held<Services> {
  readonly services: Map<keyof Services, SharedService<Services[keyof Services]>>
  /** War sie offen, als jemand nachsah? Dann endet alles, sobald sie es nicht mehr ist. */
  readonly lifetime: AbortController
  open: boolean
  calls: number
  /** Was `whileOpen` für sie hält. */
  attached?: Disposable | undefined
}

/** Der Auflöser, wie ihn der Zusammenbau hält; `dispose` beendet jeden Dienst. */
interface OwnedEnvironmentServices<Services> extends EnvironmentServices<Services>, Disposable {
  /** Eine Umgebung ist offen: Was mit dem Öffnen entsteht (`fromOpening`), entsteht jetzt. */
  environmentOpened(): void
  /** Eine Umgebung ist nicht mehr offen: Ihre Dienste enden. */
  environmentClosed(): void
  /** Endet mit genau dieser Öffnung, auch ohne Fenster. */
  signalFor(environment: AbsolutePath): AbortSignal
}

const notOpen = { reason: 'environment-not-open' } as const

export function createEnvironmentServices<Services>(
  parts: EnvironmentServicesParts<Services>
): OwnedEnvironmentServices<Services> {
  const { services, extensionOn, pathPlatform, log } = parts
  type Entry = Held<Services>
  const newEntry = (open: boolean): Entry => ({ services: new Map(), lifetime: new AbortController(), open, calls: 0 })
  const environments = new Map<AbsolutePath, Entry>()
  const profile = newEntry(true)
  let ended = false

  /** Unter welchem Pfad diese Umgebung offen ist. */
  const openAs = (environment: AbsolutePath): AbsolutePath | undefined =>
    parts.openEnvironments().find((open) => samePath(open, environment, pathPlatform))

  function end(entry: Entry): void {
    entry.lifetime.abort()
    const { services: held, attached } = entry
    // Das Jüngste zuerst: Dienste hören noch, was die Quellen melden.
    const all: Partial<Disposable>[] = [...held.values(), ...(attached ? [attached] : [])]
    held.clear()
    entry.attached = undefined
    for (const service of all) {
      try {
        service.dispose?.()
      } catch (error) {
        log.error('Dienst einer Umgebung beenden', error)
      }
    }
  }
  function endEnvironment(environment: AbsolutePath, entry: Entry): void {
    // Nach Schließen und Öffnen steht hier schon ein neuer Eintrag; der bleibt.
    if (environments.get(environment) !== entry) return
    environments.delete(environment)
    end(entry)
  }
  function environmentClosed(): void {
    for (const [environment, entry] of [...environments]) {
      if (openAs(environment) !== undefined) entry.open = true
      else if (entry.open || entry.calls === 0) endEnvironment(environment, entry)
    }
  }

  /** Warum dieser Aufrufer hier keinen Dienst bekommt. */
  function refusal(caller: ServiceCaller, environment: AbsolutePath | undefined): NoService | undefined {
    if (ended) return notOpen
    if (caller.kind !== 'plugin') return undefined
    if (environment !== undefined && openAs(environment) === undefined) return notOpen
    return extensionOn(caller.id, environment) ? undefined : { reason: 'extension-off' }
  }

  /** Der Eintrag der Umgebung und wie ein Aufruf ihn loslässt. */
  function hold(named: AbsolutePath): { entry: Entry; environment: AbsolutePath; release(): void } {
    const opened = openAs(named)
    const environment = opened ?? named
    const entry = environments.get(environment) ?? newEntry(false)
    environments.set(environment, entry)
    entry.open ||= opened !== undefined
    entry.calls += 1
    return {
      entry,
      environment,
      release() {
        entry.calls -= 1
        if (entry.calls === 0 && openAs(environment) === undefined) endEnvironment(environment, entry)
      }
    }
  }

  /** Ohne `await`: Zwei gleichzeitige erste Aufrufe bekommen denselben Dienst. */
  function sharedIn<Name extends keyof Services>(
    { services: held }: Entry,
    name: Name,
    create: () => SharedService<Services[Name]>
  ): SharedService<Services[Name]> {
    // Unter `name` steht immer der Dienst dieses Namens; das kann der Typ der Map nicht sagen.
    const known = held.get(name) as SharedService<Services[Name]> | undefined
    if (known) return known
    const made = create()
    held.set(name, made)
    return made
  }

  function environmentOpened(): void {
    if (ended) return
    for (const environment of new Set(parts.openEnvironments().map((open) => openAs(open) ?? open))) {
      const entry = environments.get(environment) ?? newEntry(true)
      environments.set(environment, entry)
      entry.open = true
      attach(entry, environment)
      for (const name of Object.keys(services) as (keyof Services)[]) begin(entry, environment, name)
    }
  }
  /** Scheitert es, öffnet die Umgebung trotzdem, und das nächste Öffnen versucht es noch einmal. */
  function attach(entry: Entry, environment: AbsolutePath): void {
    if (entry.attached) return
    try {
      entry.attached = parts.whileOpen?.(environment)
    } catch (error) {
      log.error('Eine offene Umgebung verfolgen', error)
    }
  }
  /** Scheitert einer, öffnet die Umgebung trotzdem; der erste Aufruf versucht es noch einmal. */
  function begin(entry: Entry, environment: AbsolutePath, name: keyof Services): void {
    const definition = services[name]
    if (definition.wholeProfile || !definition.fromOpening) return
    try {
      sharedIn(entry, name, () => definition.create(environment))
    } catch (error) {
      log.error('Dienst einer Umgebung mit dem Öffnen anlegen', error)
    }
  }

  function take<Name extends keyof Services>(
    name: Name,
    { caller, environment: named }: ServiceTarget
  ): { service: Services[Name]; release(): void } | NoService {
    const refused = refusal(caller, named)
    if (refused) return refused
    const viewer: ServiceViewer = caller.kind === 'plugin' ? { kind: 'extension', id: caller.id } : caller
    const definition = services[name]
    if (definition.wholeProfile) {
      return { service: sharedIn(profile, name, () => definition.create()).for(viewer), release: () => undefined }
    }
    if (named === undefined) return notOpen
    const { entry, environment, release } = hold(named)
    try {
      return { service: sharedIn(entry, name, () => definition.create(environment)).for(viewer), release }
    } catch (error) {
      release()
      throw error
    }
  }

  return {
    async use(name, target, run) {
      const taken = take(name, target)
      if ('reason' in taken) return taken
      try {
        return await run(taken.service)
      } finally {
        taken.release()
      }
    },
    until(signal, name, target) {
      const taken = take(name, target)
      if ('reason' in taken) return taken
      if (signal.aborted) taken.release()
      else signal.addEventListener('abort', () => taken.release(), { once: true })
      return taken.service
    },
    signalFor(environment) {
      const current = openAs(environment)
      const entry = current && environments.get(current)
      return entry && entry.open ? entry.lifetime.signal : AbortSignal.abort()
    },
    environmentOpened,
    environmentClosed,
    dispose() {
      ended = true
      for (const [environment, entry] of [...environments]) endEnvironment(environment, entry)
      end(profile)
    }
  }
}
