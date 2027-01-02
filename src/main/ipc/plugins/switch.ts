/**
 * Der Schalter der Liste für die Haupt-Teile (erweiterungen/07, Q11): Welche Erweiterung aus ist, steht in der
 * Einstellung `pluginSwitches` mit der Vorgabe aus den Daten (`switchedOff`); jedes Setzen gleicht die laufenden Bereiche ab, ohne Neustart. Erst enden die, die
 * nicht mehr starten dürfen (Nutzer vor dem, was sie nutzen), dann starten die neuen in Abhängigkeitsfolge
 * (`switchedOrder`). Was durchläuft, bleibt unberührt. Schließt von einer noch etwas (`closes`), startet sie erst
 * danach wieder. Wirft ihr Start, gilt sie als fehlgeschlagen mit Grund (`failures`), wie „aus“ für die, die sie
 * nutzen; Aus- und wieder Einschalten versucht es neu.
 */
import type { FailureReason } from '../../../shared/plugins/failure'
import { switchedOff, switchedOrder } from '../../../shared/plugins/order'
import type { Scope } from '../../lifecycle'
import type { Disposable } from '../../ports/disposable'
import type { Logger } from '../../ports/logger'
import type { Settings } from '../../settings'
import type { AppRouter } from '../sender'
import { mainPluginStarter, type AnyMainPlugin, type PartsOf, type StartOptions } from './define'

interface SwitchOptions extends StartOptions {
  /** Nur verfügbare Haupt-Teile dürfen Abhängigkeiten im Nutzer-Host erfüllen. */
  onAvailable?:
    | ((ids: readonly string[], active: ReadonlySet<string>, failures: ReadonlyMap<string, FailureReason>) => void)
    | undefined
  settings: Pick<Settings, 'get' | 'onSet'>
}

interface Switched extends Disposable {
  /** Je fehlgeschlagener Erweiterung ihr Grund. */
  failures(): ReadonlyMap<string, FailureReason>
  /** Ob die Erweiterung `id` gerade läuft: an, gestartet, nicht fehlgeschlagen und nicht „braucht X“. */
  running(id: string): boolean
}

export function switchMainPlugins<L extends readonly AnyMainPlugin[]>(
  list: L,
  router: AppRouter,
  parts: PartsOf<L>,
  log: Pick<Logger, 'error'>,
  { settings, onAvailable, ...options }: SwitchOptions
): Switched {
  // Ein später Fehlschlag (beim ersten Gebrauch, erweiterungen/19) gilt wie einer beim Start.
  const onFailed = (id: string, failure: FailureReason, scope: Scope): void => {
    if (running.get(id) !== scope) return
    stop(id, scope)
    failures.set(id, failure)
    apply()
  }
  const active = new WeakSet<Scope>()
  function onActivated(id: string, scope: Scope): void {
    active.add(scope)
    // Ein Sofortstart meldet seinen Stand am Ende des Abgleichs.
    if (running.get(id) === scope) report()
  }
  function report(): void {
    if (!onAvailable || ended) return
    const available = [...running].filter(([, scope]) => scope.alive)
    onAvailable(
      available.map(([id]) => id),
      new Set(available.flatMap(([id, scope]) => (active.has(scope) ? [id] : []))),
      new Map(failures)
    )
  }
  const starter = mainPluginStarter(list, router, parts, log, { ...options, onFailed, onActivated })
  // In der Folge des Starts: Rückwärts enden Nutzer vor dem, was sie nutzen.
  const usesOf = (id: string): readonly string[] => starter.plugins.find((plugin) => plugin.id === id)?.uses ?? []
  const running = new Map<string, Scope>()
  const failures = new Map<string, FailureReason>()
  let ended = false
  const stop = (id: string, scope: Scope): void => {
    scope.dispose()
    running.delete(id)
  }

  function apply(): void {
    if (ended) return
    // Ein gespeichertes „aus“ einer festen Erweiterung zählt nicht (architecture/130, `switchedOff`).
    const disabled = switchedOff(starter.plugins, settings.get('pluginSwitches'))
    // Abgeschaltet vergisst sie ihren Fehlschlag: Einschalten versucht es neu. Eine feste bleibt fehlgeschlagen.
    for (const id of disabled) failures.delete(id)
    const { start, states } = switchedOrder(starter.plugins, disabled, [...failures.keys()])
    for (const [id, scope] of [...running].reverse()) if (states.get(id)?.state !== 'ready') stop(id, scope)
    const failed = startAll(start.filter((id) => !running.has(id) && !failures.has(id)))
    // Fehlgeschlagen: ab jetzt wie aus für die, die sie nutzen; die übrigen starten weiter.
    if (failed) {
      failures.set(failed.id, failed.failure)
      apply()
      return
    }
    report()
  }

  /** Startet in Abhängigkeitsfolge bis zur ersten, die fehlschlägt. */
  function startAll(ids: readonly string[]): { id: string; failure: FailureReason } | undefined {
    const waiting = new Set<string>()
    for (const id of ids) {
      if (waits(id, waiting)) continue
      const started = starter.start(id)
      if (started && !started.ok) return { id, failure: started.failure }
      if (started) running.set(id, started.scope)
    }
    return undefined
  }

  /** Schließt noch etwas vom letzten Mal, kommt sie danach dran; bis dahin, was sie nutzt, auch nicht. */
  function waits(id: string, waiting: Set<string>): boolean {
    const closing = starter.closing(id)
    if (!closing && !usesOf(id).some((used) => waiting.has(used))) return false
    waiting.add(id)
    if (closing) void closing.then(apply)
    return true
  }

  apply()
  const unsubscribe = settings.onSet((key) => {
    if (key === 'pluginSwitches') apply()
  })
  return {
    failures: () => new Map(failures),
    running: (id) => running.get(id)?.alive ?? false,
    dispose() {
      ended = true
      unsubscribe()
      for (const [id, scope] of [...running].reverse()) stop(id, scope)
    }
  }
}
