/**
 * Die Aufsicht über den Erweiterungs-Host-Prozess (erweiterungen/12, Q12, Q20, Q23, ADR 0024): Die Haupt-Teile der
 * Nutzer-Erweiterungen laufen in einem gemeinsamen `utilityProcess`, nie im Hauptprozess. Die Aufsicht startet ihn,
 * sobald es Haupt-Teile gibt, die laufen sollen (bereit, nicht abgeschaltet, nicht fehlgeschlagen), und neu, wenn
 * sich diese Menge ändert (`refresh`). Der Host holt genau diese Menge (`parts`).
 *
 * Fehler (Q23): Endet der Host von selbst, startet sie ihn neu. Endet er wieder innerhalb von `CRASH_LIMIT`,
 * schaltet sie die Instanz ab, deren Code zuletzt lief (`enter`, auch vor Ereignis-Handlern; ohne Angabe alle dieses
 * Hosts), mit Grund `crashed`, meldet es leise im Fenster (`notify`) und startet die übrigen neu. Ein Bündel, das
 * nicht lädt, ist `load-failed`, und wer es braucht, fällt aus der Menge (`hostOrder`, Q22). Abgeschaltet heißt hier:
 * für diesen Lauf der App aus der Menge genommen, je Instanz (`<id>.<scope>`); Einstellungen und Daten bleiben. Aus
 * und wieder ein, neuer Code oder Neuladen (`forget`) versuchen es neu. Antwortet der Host auf `ping` nicht in der
 * Frist (Endlosschleife), beendet sie ihn, und es zählt wie ein Absturz. Das Fenster bleibt in jedem Fall bedienbar:
 * Der Host ist ein eigener Prozess, und jeder Aufruf hat eine Frist.
 *
 * Getrennt wegen `slow-consumer` (`SLOW_CONSUMER_EXIT`, ADR 0027) ist kein Absturz: Der Kern meldet den Cursor
 * (`slowConsumer`), der neue Host holt ihn einmal (`cursor`) und liest damit nach. Wiederholt es sich innerhalb von
 * `SLOW_LIMIT`, schaltet sie die zuletzt aktive Instanz mit `too-slow` ab, statt endlos neu zu starten.
 *
 * Aufrufe des eigenen Vertrags `ext.<id>.*` (Q20) reicht sie an den Host (`called`) und wartet auf `reply`. Im
 * abgesicherten Start (`safeMode`) startet sie nichts.
 */
import type { EventId } from '../../../shared/brands'
import type { CallReason } from '../../../shared/extension-api/own-contract'
import { idOfInstance } from '../../../shared/extension-api/discover'
import { SLOW_CONSUMER_EXIT } from '../../../shared/extension-api/host-process'
import { extensionHost, MAIN_PART_CHARS } from '../../../shared/contract/extension-host'
import type { FailureReason } from '../../../shared/plugins/failure'
import type { Connection } from '../../ports/connection'
import type { Disposable } from '../../ports/disposable'
import type { Logger } from '../../ports/logger'
import { hostOrder } from './host-order'
import type { MainPart } from './user-extensions'

/** Fristen: Lebenszeichen erfragen, darauf warten, auf eine Antwort warten. */
export const HOST_TIMING = { pingMs: 5_000, aliveMs: 10_000, callMs: 30_000 } as const

/**
 * So viele Abstürze innerhalb dieser Zeit schalten ab (Q23: einmal neu starten, beim zweiten abschalten). Liegen sie
 * weiter auseinander, startet der Host jedes Mal neu: Ein seltener Absturz nach Stunden ist kein kaputter Code.
 */
export const CRASH_LIMIT = { crashes: 2, withinMs: 60_000 } as const

/** So oft innerhalb dieser Zeit getrennt wegen `slow-consumer` schaltet die zuletzt aktive Instanz ab (`too-slow`). */
export const SLOW_LIMIT = { disconnects: 2, withinMs: 60_000 } as const

type Answer = { readonly output: unknown } | { readonly reason: CallReason }

/** Ein laufender Host-Prozess, wie der Adapter ihn gibt (`HostHandle` in `adapters/electron/extension-host-port.ts`). */
interface HostProcess extends Disposable {
  /** Er endete von selbst, mit Exit-Code und dem Ende von stderr. */
  onExit(listener: (code: number, stderr: string) => void): void
}

interface Options {
  /** Startet einen neuen Host-Prozess (`extensionHostIpc(...).start(build)`). */
  start(): HostProcess
  /** Die Haupt-Teile der bereiten Erweiterungen (`UserExtensions.mainParts`). */
  parts(): Promise<readonly MainPart[]>
  /** Die abgeschalteten Erweiterungen (Einstellung `disabledPlugins`). */
  disabled(): readonly string[]
  safeMode: boolean
  /** Die Kern-Erweiterungen, die laufen: Eine Nutzer-Erweiterung darf sie in `uses` nennen (Q22). */
  core?(): readonly string[]
  /** Meldet dem Fenster leise, dass eine Instanz (`<id>` oder `<id>.<scope>`) mit Grund abgeschaltet ist. */
  notify(key: string, reason: FailureReason): void
  log: Pick<Logger, 'error' | 'info'>
}

export interface ExtensionHost extends Disposable {
  readonly safeMode: boolean
  /** Gleicht ab, was laufen soll, und startet den Host dafür (neu) oder beendet ihn. */
  refresh(): Promise<void>
  /** Eine Verbindung hat ihr `welcome` bekommen; die des Hosts nimmt die Aufsicht. */
  opened(connection: Connection): void
  /** Die Instanzen (`<id>` oder `<id>.<scope>`), die die Aufsicht in diesem Lauf abschaltete, mit Grund. */
  failures(): ReadonlyMap<string, FailureReason>
  /** Der Kern trennte den Host wegen `slow-consumer`; ab `cursor` liest der nächste nach (ADR 0027). */
  slowConsumer(cursor: EventId | undefined): void
  /** Der Cursor zum Nachlesen für den Host, der gerade startet; einmal, danach keiner. */
  cursor(): EventId | undefined
  /** Vergisst die Fehlschläge jeder Instanz von `id`: Neu laden im Entwicklermodus versucht es neu (erweiterungen/13). */
  forget(id: string): void
  /** Was der Host startet. */
  parts(): Promise<readonly MainPart[]>
  enter(key: string): void
  failed(key: string, reason: 'load-failed'): void
  reply(call: number, answer: Answer): void
  alive(): void
  /** Ruft `name` des eigenen Vertrags der Instanz `key`; ohne Instanz oder Host `not-running`. */
  call(key: string | undefined, name: string, input: unknown): Promise<Answer>
}

const notRunning = { reason: 'not-running' } as const
const signature = (parts: readonly MainPart[]) => parts.map(({ key, code }) => `${key}\n${code}`).join('\0')

/** Ein Fehlschlag einer Instanz, mit dem Code, der scheiterte: Neuer Code versucht es neu. */
interface Failure {
  readonly reason: FailureReason
  readonly code: string | undefined
}

export function createExtensionHost(options: Options): ExtensionHost {
  const { log, safeMode } = options
  const failures = new Map<string, Failure>()
  const pending = new Map<number, { resolve(answer: Answer): void; timer: ReturnType<typeof setTimeout> }>()
  /** Der laufende Host und seine Haupt-Teile in Startfolge (`hostOrder`). */
  let current: { readonly handle: Disposable; parts: readonly MainPart[] } | undefined
  let connection: Connection | undefined
  /** Wann der Host zuletzt abstürzte bzw. wegen `slow-consumer` getrennt wurde, nur die jüngsten. */
  const crashes = recentTimes(CRASH_LIMIT.crashes, CRASH_LIMIT.withinMs)
  const slow = recentTimes(SLOW_LIMIT.disconnects, SLOW_LIMIT.withinMs)
  let resume: EventId | undefined
  let lastEntered: string | undefined
  let nextCall = 0
  let pinger: ReturnType<typeof setInterval> | undefined
  let silentSince: number | undefined
  let disposed = false

  function settleAll(): void {
    for (const [call, { resolve, timer }] of pending) {
      clearTimeout(timer)
      pending.delete(call)
      resolve(notRunning)
    }
  }

  function stop(): void {
    clearInterval(pinger)
    pinger = undefined
    connection = undefined
    current?.handle.dispose()
    current = undefined
    settleAll()
  }

  /** Merkt den Fehlschlag der Instanz `key` mit dem Code, der scheiterte; das Fenster erfährt es leise. */
  function record(key: string, reason: FailureReason, code: string | undefined): void {
    failures.set(key, { reason, code })
    options.notify(key, reason)
  }

  /** Schaltet die Instanz `key` ab, mit Grund und dem Code, der scheiterte. */
  function fail(key: string, reason: FailureReason): void {
    record(key, reason, current?.parts.find((one) => one.key === key)?.code)
    // Wer sie braucht, startete der Host nicht (Q22): ohne Neustart aus der Menge, wie sie jetzt gälte.
    if (current) current.parts = ordered(current.parts.filter((one) => one.key !== key))
  }

  const ordered = (parts: readonly MainPart[]) => hostOrder(parts, options.core?.() ?? [])

  /** Aus und wieder ein, oder neuer Code (anderer Hash): Der Fehlschlag gilt nicht mehr. */
  function forgetChanged(parts: readonly MainPart[], off: ReadonlySet<string>): void {
    for (const [key, { code }] of failures) {
      const now = parts.find((one) => one.key === key)?.code
      if (off.has(idOfInstance(key)) || (now !== undefined && code !== undefined && now !== code)) failures.delete(key)
    }
  }

  /** Größer als der Vertrag trägt: Diese ist load-failed, statt dass der Host gar keine bekommt. */
  function failOversized(parts: readonly MainPart[]): void {
    for (const { key, code } of parts)
      if (code.length > MAIN_PART_CHARS && !failures.has(key)) record(key, 'load-failed', code)
  }

  async function wanted(): Promise<readonly MainPart[]> {
    if (safeMode || disposed) return []
    const off = new Set(options.disabled())
    const parts = await options.parts()
    forgetChanged(parts, off)
    failOversized(parts)
    return ordered(parts.filter(({ id, key }) => !off.has(id) && !failures.has(key)))
  }

  function start(parts: readonly MainPart[]): void {
    lastEntered = undefined
    const handle = options.start()
    const started = { handle, parts }
    current = started
    handle.onExit((code, stderr) => {
      if (current !== started) return
      log.error('Erweiterungs-Host beendet', `Code ${code}${stderr ? `, stderr: ${stderr}` : ''}`)
      void lost(code === SLOW_CONSUMER_EXIT)
    })
  }

  /** Der Host endete von selbst, hing oder kam nicht nach: neu starten; zu oft, dann abschalten, wem es galt. */
  async function lost(slowConsumer: boolean): Promise<void> {
    const parts = current?.parts ?? []
    const blamed = lastEntered
    stop()
    const reason = slowConsumer ? 'too-slow' : 'crashed'
    if ((slowConsumer ? slow : crashes).tooOften())
      for (const { key, code } of blamed ? parts.filter((one) => one.key === blamed) : parts) record(key, reason, code)
    await refresh()
  }

  async function apply(): Promise<void> {
    const parts = await wanted()
    if (disposed) return
    if (current && signature(current.parts) === signature(parts)) return
    stop()
    if (parts.length > 0) start(parts)
  }

  /** Ein Abgleich nach dem anderen; wer während eines Abgleichs fragt, bekommt einen danach (mit neuem Stand). */
  let applying: Promise<void> | undefined
  let queued: Promise<void> | undefined
  function refresh(): Promise<void> {
    if (queued) return queued
    if (!applying) {
      applying = apply().finally(() => (applying = undefined))
      return applying
    }
    queued = applying.then(() => {
      queued = undefined
      return refresh()
    })
    return queued
  }

  function watch(): void {
    clearInterval(pinger)
    silentSince = undefined
    pinger = setInterval(() => {
      const now = Date.now()
      if (silentSince !== undefined && now - silentSince >= HOST_TIMING.aliveMs) {
        log.error('Erweiterungs-Host antwortet nicht', lastEntered ?? 'unbekannt')
        void lost(false)
        return
      }
      silentSince ??= now
      connection?.send(extensionHost.ping.channel, null)
    }, HOST_TIMING.pingMs)
  }

  return {
    safeMode,
    refresh,
    opened(opened) {
      if (opened.kind !== 'extension-host' || !current) return
      connection = opened
      watch()
    },
    slowConsumer(cursor) {
      resume = cursor
    },
    cursor() {
      const once = resume
      resume = undefined
      return once
    },
    failures: () => new Map([...failures].map(([key, { reason }]) => [key, reason])),
    forget(id) {
      for (const key of [...failures.keys()]) if (idOfInstance(key) === id) failures.delete(key)
    },
    parts: async () => current?.parts ?? [],
    enter(key) {
      lastEntered = key
    },
    failed: fail,
    reply(call, answer) {
      const waiting = pending.get(call)
      if (!waiting) return
      clearTimeout(waiting.timer)
      pending.delete(call)
      waiting.resolve(answer)
    },
    alive() {
      silentSince = undefined
    },
    call(key, name, input) {
      if (!connection || !key || !current?.parts.some((one) => one.key === key)) return Promise.resolve(notRunning)
      const call = nextCall++
      const sent = connection
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          pending.delete(call)
          resolve({ reason: 'timeout' })
        }, HOST_TIMING.callMs)
        pending.set(call, { resolve, timer })
        sent.send(extensionHost.called.channel, { call, key, name, input })
      })
    },
    dispose() {
      disposed = true
      stop()
    }
  }
}

/** Zählt Zeitpunkte; `tooOften` ist `true`, wenn es `limit` innerhalb von `withinMs` sind (dann von vorn). */
function recentTimes(limit: number, withinMs: number): { tooOften(): boolean } {
  let times: number[] = []
  return {
    tooOften() {
      const now = Date.now()
      times = [...times.filter((at) => now - at < withinMs), now]
      if (times.length < limit) return false
      times = []
      return true
    }
  }
}
