/**
 * Haupt-Teile im Erweiterungs-Host starten beim ersten Gebrauch (erweiterungen/19, Q17): beim ersten Aufruf des eigenen
 * Vertrags (`called`), beim ersten Aufruf einer Fähigkeit, die sie anbietet (`capability`, erweiterungen/35), oder beim
 * ersten Ereignis aus `activation.events` des Manifests. Vorher läuft kein Code der
 * Erweiterung. Vor ihr starten, was sie nutzt (`uses`), aus derselben Gruppe (Nutzerdaten oder ihr Ordner, wie
 * `hostOrder`); `activate` hat die Frist `HOST_ACTIVATE_MS`. Lädt sie nicht oder hängt sie, ist sie `load-failed`, und
 * wer sie nutzt, startet nicht (Q22).
 *
 * Das auslösende Ereignis bekommt sie nach `activate` noch: Ihre Handler dafür kamen erst mit `activate`. Was während
 * `activate` an Ereignissen kommt, wartet und kommt danach, in der Folge des Eingangs, ohne Doppel.
 */
import type { CoreEvent } from '../shared/contract/events'
import { onceVia, type EventName, type EventsApi, type OnOptions } from '../shared/contract/events/subscribe'
import { fitsWhere } from '../shared/contract/events/fits-where'
import { matchesWhere, type WhereData } from '../shared/contract/events/where'
import type { ExtensionManifest } from '../shared/extension-api/manifest'
import type { HostEvents } from './events'

type Handler = (event: CoreEvent) => void

/** Was die Aktivierung von einem Haupt-Teil braucht; `activate` ruft `enter` und hält die Frist selbst. */
interface Activatable {
  readonly key: string
  readonly manifest: ExtensionManifest
  /** Startet den Teil (Bündel laden, `activate`); `false`, wenn er nicht lädt oder hängt. */
  activate(): Promise<boolean>
}

type State = 'idle' | Promise<boolean> | boolean

/** Die Ereignisse einer Erweiterung, solange sie startet: Was ihre Handler verpassten, kommt danach. */
function gatedEvents(events: HostEvents, triggers: ReadonlySet<string>) {
  type Listener = { name: string; handler: Handler; where: WhereData | undefined }
  const listeners = new Map<Listener, () => void>()
  const stops: Array<() => void> = []
  // Auslöser gelten auch für erst danach angemeldete Empfänger. Andere Ereignisse
  // erreichen nur die bei ihrem Eingang bestehende Anmeldung.
  const queue: { event: CoreEvent; target?: Listener }[] = []
  let state: 'starting' | 'open' | 'closed' = 'starting'
  const on = ((name: EventName, handler: Handler, options?: OnOptions<unknown>) => {
    const where = options?.where as WhereData | undefined
    if (state === 'closed' || !fitsWhere(name, where)) return () => {}
    const target = { name, handler, where }
    const subscribe = events.on as (name: string, handler: Handler, options?: OnOptions<unknown>) => () => void
    const stop = subscribe(
      name,
      (event) => {
        if (state === 'open') handler(event)
        else if (state === 'starting' && !triggers.has(name)) queue.push({ event, target })
      },
      options
    )
    listeners.set(target, stop)
    return () => {
      if (listeners.delete(target)) stop()
    }
  }) as EventsApi['on']
  function dispatch(event: CoreEvent, target?: Listener) {
    if (target) {
      if (listeners.has(target)) target.handler(event)
      return
    }
    for (const listener of [...listeners.keys()]) {
      if (listener.name === event.name && listeners.has(listener) && matchesWhere(event.payload, listener.where))
        listener.handler(event)
    }
  }
  return {
    on,
    once: onceVia(on),
    since: ((cursor) => events.since(cursor)) as EventsApi['since'],
    listen(start: () => void): void {
      const subscribe = events.on as (name: string, handler: Handler) => () => void
      for (const name of triggers)
        stops.push(
          subscribe(name, (event) => {
            queue.push({ event })
            start()
          })
        )
    },
    close(): void {
      state = 'closed'
      queue.length = 0
      for (const stop of stops.splice(0)) stop()
      for (const stop of listeners.values()) stop()
      listeners.clear()
    },
    flush(): void {
      if (state !== 'starting') return
      for (const { event, target } of queue) dispatch(event, target)
      queue.length = 0
      if (state === 'starting') state = 'open'
      for (const stop of stops.splice(0)) stop()
    }
  }
}

type GatedEvents = ReturnType<typeof gatedEvents>

/** Die Gruppe eines Teils: leer für die Nutzerdaten, sonst sein Ordner (`<id>.<scope>`). */
const scopeOf = ({ key, manifest }: Pick<Activatable, 'key' | 'manifest'>): string => key.slice(manifest.id.length + 1)

/**
 * Hält die Teile ungestartet bereit. `events` gibt jeder Erweiterung ihre aufgehaltenen Ereignisse (`gate`), `failed`
 * meldet einen Fehlschlag an den Kern.
 */
export function hostActivation(events: HostEvents, failed: (key: string) => void) {
  const parts = new Map<string, { part: Activatable; state: State; gate: GatedEvents }>()

  /** Was `key` nutzt, aus derselben Gruppe oder den Nutzerdaten; fehlt eines, ist es nicht da (Kern oder aus). */
  const usedBy = (part: Activatable): string[] =>
    part.manifest.uses.flatMap((id) => {
      const same = [...parts.values()].find(({ part: one }) => one.manifest.id === id && scopeOf(one) === scopeOf(part))
      const own = [...parts.values()].find(({ part: one }) => one.manifest.id === id && scopeOf(one) === '')
      const found = same ?? own
      return found ? [found.part.key] : []
    })

  async function run(key: string): Promise<boolean> {
    const entry = parts.get(key)
    if (!entry) return false
    for (const used of usedBy(entry.part))
      // Was sie nutzt, läuft nicht: Sie startet nicht, wie beim Start des Hosts (Q22); kein eigener Fehlschlag.
      if (!(await activate(used))) {
        entry.state = false
        entry.gate.close()
        return false
      }
    const ready = await entry.part.activate()
    entry.state = ready
    if (ready) entry.gate.flush()
    else {
      entry.gate.close()
      failed(key)
    }
    return ready
  }

  /** Startet `key` einmal; `true`, wenn es läuft. Wer es nochmal fragt, wartet auf denselben Start. */
  function activate(key: string): Promise<boolean> {
    const entry = parts.get(key)
    if (!entry) return Promise.resolve(false)
    if (entry.state === 'idle') entry.state = run(key)
    return Promise.resolve(entry.state)
  }

  return {
    /** Legt einen Teil bereit, ohne ihn zu starten; seine Auslöser hören ab jetzt. `gate` gibt seiner API Ereignisse. */
    add(part: Activatable, gate: GatedEvents): void {
      parts.set(part.key, { part, state: 'idle', gate })
      gate.listen(() => void activate(part.key))
    },
    activate,
    gatedEvents: (triggers: readonly string[]) => gatedEvents(events, new Set(triggers))
  }
}
