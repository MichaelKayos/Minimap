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
 * Gestartet wird ein Haupt-Teil im Host beim ersten Gebrauch (erweiterungen/19). Gleich beim Start des Hosts
 * (`startsAtOnce`) startet, was vor seinem Neustart lief (`enter`), was eben neu geladen wurde (`forget`, Q25), und was
 * auf `environment.opened` wartet, wenn ein Ordner, für den es gälte, schon offen ist: Das Ereignis kam vor dem Host.
 *
 * Aufrufe des eigenen Vertrags `ext.<id>.*` (Q20) reicht sie an den Host (`called`) und wartet auf `reply`; ebenso
 * Aufrufe einer Fähigkeit, die ein Haupt-Teil anbietet (`callCapability`, erweiterungen/35, Stellvertreter in
 * `./host-capabilities.ts`). Wer die laufende Menge braucht, hört `onParts`. Ebenso fragt sie die Eingreifer der
 * Nutzer-Erweiterungen vor Lauf und Aufgabe (`intercept`, architecture/136): je laufender Instanz, deren Manifest die
 * Ebene unter `intercepts` erklärt, in der Folge des Hosts. Bleibt der Host stumm oder endet er, gilt die Antwort als
 * Absturz; die App und die übrigen Erweiterungen stört das nicht. Im abgesicherten Start (`safeMode`) startet sie
 * nichts.
 */
import type { RuntimeObserver } from '../../ports/runtime-observer'
import type { EventId } from '../../../shared/brands'
import type { CapabilityName } from '../../../shared/capabilities/names'
import type { CallReason } from '../../../shared/extension-api/own-contract'
import { idOfInstance } from '../../../shared/extension-api/discover'
import { HOST_ACTIVATE_MS, SLOW_CONSUMER_EXIT } from '../../../shared/extension-api/host-process'
import { extensionHost, MAIN_PART_CHARS } from '../../../shared/contract/extension-host'
import type { FailureReason } from '../../../shared/plugins/failure'
import type { Connection } from '../../ports/connection'
import type { Disposable } from '../../ports/disposable'
import type { Logger } from '../../ports/logger'
import { hostOrder } from './host-order'
import { registerUserExtensions } from './user-register'
import type { MainPart } from './user-extensions'
import { INTERCEPT_MS, type InterceptLevel, type RunStep, type TaskStep } from '../../../shared/extension-api/intercept'
import type { Interceptor, InterceptReply } from '../../workflows'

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
/** Der Aufruf erreichte den Host nie (erweiterungen/35): keine Instanz, keine Verbindung in der Frist. */
type NotSent = { readonly reason: 'not-sent' }

/** Ein laufender Host-Prozess, wie der Adapter ihn gibt (`HostHandle` in `adapters/electron/extension-host-port.ts`). */
interface HostProcess extends Disposable {
  /** Er endete von selbst, mit Exit-Code und dem Ende von stderr. */
  onExit(listener: (code: number, stderr: string) => void): void
}

interface Options {
  runtime?: RuntimeObserver | undefined
  /** Startet einen neuen Host-Prozess (`extensionHostIpc(...).start(build)`). */
  start(): HostProcess
  /** Die Haupt-Teile der bereiten Erweiterungen (`UserExtensions.mainParts`). */
  parts(): Promise<readonly MainPart[]>
  /** Ist die Erweiterung abgeschaltet (Einstellung `pluginSwitches`, über `isSwitchedOff`)? */
  isOff(id: string): boolean
  safeMode: boolean
  /** Die Kern-Erweiterungen, die laufen: Eine Nutzer-Erweiterung darf sie in `uses` nennen (Q22). */
  core?(): readonly string[]
  /**
   * Ein Ordner ist offen, für den `environment.opened` der Instanz `key` gälte: aus einem Ordner seiner, aus den
   * Nutzerdaten irgendeiner. Ohne Angabe keiner.
   */
  environmentOpen?(key: string): boolean
  environmentOf?(key: string): string | undefined
  mayIntercept?(part: MainPart, environment: string): boolean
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
  isCurrent(sender: Connection): boolean
  /** Die Instanzen (`<id>` oder `<id>.<scope>`), die die Aufsicht in diesem Lauf abschaltete, mit Grund. */
  failures(): ReadonlyMap<string, FailureReason>
  /** Der Kern trennte den Host wegen `slow-consumer`; ab `cursor` liest der nächste nach (ADR 0027). */
  slowConsumer(cursor: EventId | undefined): void
  /** Der Cursor zum Nachlesen für den Host, der gerade startet; einmal, danach keiner. */
  cursor(): EventId | undefined
  /**
   * Vergisst die Fehlschläge jeder Instanz von `id`: Neu laden im Entwicklermodus versucht es neu (erweiterungen/13),
   * und der nächste Host startet sie gleich (Q25, erweiterungen/19).
   */
  forget(id: string): void
  /** Was der Host startet. */
  parts(): Promise<readonly MainPart[]>
  /** Startet der Host `part` gleich statt beim ersten Gebrauch (erweiterungen/19)? */
  startsAtOnce(part: MainPart): boolean
  enter(key: string): void
  failed(key: string, reason: 'load-failed'): void
  reply(call: number, answer: Answer, sender?: Connection): void
  alive(): void
  /** Ruft `name` des eigenen Vertrags der Instanz `key`; ohne Instanz oder Host `not-running`. */
  call(key: string | undefined, name: string, input: unknown): Promise<Answer>
  /**
   * Ruft `method` der Fähigkeit `capability` bei der Instanz `key` (erweiterungen/35). Läuft die Instanz, aber der
   * Host ist noch nicht verbunden, wartet es darauf, höchstens `HOST_ACTIVATE_MS`. `not-sent`, wenn der Aufruf den
   * Host nie erreichte; danach `timeout` (`HOST_ACTIVATE_MS` ab dem Senden, auch wenn der Aufruf erst aktiviert) oder
   * `not-running` (Absturz, Abbau).
   */
  callCapability(
    key: string | undefined,
    capability: CapabilityName,
    method: string,
    input: unknown
  ): Promise<Answer | NotSent>
  /** Meldet jede Änderung der Haupt-Teile, die laufen sollen: Start, Ende, Fehlschlag, Abschalten, Ordner zu. */
  onParts(listener: (parts: readonly MainPart[]) => void): Disposable
  /**
   * Die Eingreifer der vorgesehenen Instanzen (architecture/136), in der Folge des Hosts: je Instanz und Ebene aus
   * `intercepts` ihres Manifests einer, mit ihren Gründen.
   */
  interceptors(): readonly Interceptor[]
}

const notRunning = { reason: 'not-running' } as const
const notSent: NotSent = { reason: 'not-sent' }
const signature = (parts: readonly MainPart[]) =>
  parts.map(({ key, code, manifest }) => `${key}\n${JSON.stringify(manifest)}\n${code}`).join('\0')

/** Ein Fehlschlag einer Instanz, mit dem Code, der scheiterte: Neuer Code versucht es neu. */
interface Failure {
  readonly reason: FailureReason
  readonly code: string | undefined
}

export function createExtensionHost(options: Options): ExtensionHost {
  const { log, safeMode } = options
  const failures = new Map<string, Failure>()
  // Ein Ausfall nimmt der Instanz die Verbindung, nicht die Pflichtprüfung.
  // Erst ein neuer Sollstand darf eine Erklärung entfernen (z. B. bewusst abgeschaltet).
  let required: readonly { key: string; manifest: MainPart['manifest']; scope: string | null | undefined }[] = []
  const pending = new Map<number, { resolve(answer: Answer): void; timer: ReturnType<typeof setTimeout> }>()
  /** Der laufende Host und seine Haupt-Teile in Startfolge (`hostOrder`). */
  let current:
    | { readonly handle: Disposable; finish: ReturnType<RuntimeObserver> | undefined; parts: readonly MainPart[] }
    | undefined
  let connection: Connection | undefined
  /** Wann der Host zuletzt abstürzte bzw. wegen `slow-consumer` getrennt wurde, nur die jüngsten. */
  const crashes = recentTimes(CRASH_LIMIT.crashes, CRASH_LIMIT.withinMs)
  const slow = recentTimes(SLOW_LIMIT.disconnects, SLOW_LIMIT.withinMs)
  let resume: EventId | undefined
  let lastEntered: string | undefined
  /** Die Instanzen, deren Code in einem Host dieses Laufs schon lief: Nach einem Neustart starten sie gleich. */
  const ran = new Set<string>()
  /** Die Erweiterungen (`id`), die eben neu geladen wurden: Der nächste Host startet sie gleich (Q25). */
  const reloaded = new Set<string>()
  let nextCall = 0
  let pinger: ReturnType<typeof setInterval> | undefined
  let silentSince: number | undefined
  let disposed = false
  /** Wer auf die Verbindung des Hosts wartet (`callCapability`), und wer die laufende Menge hört (`onParts`). */
  const awaiting = new Set<() => void>()
  const partsListeners = new Set<(parts: readonly MainPart[]) => void>()

  function partsChanged(): void {
    for (const listener of [...partsListeners]) listener(current?.parts ?? [])
    // Erst nach dem laufenden Schritt: Gleicht `apply` ab (`stop`, gleich danach `start`), wartet eine Instanz, die
    // bleibt, weiter auf die neue Verbindung. Nach einem Absturz oder Hängen (`lost`) liest der Neustart die Teile erst
    // neu; bis dahin ist die Menge leer, wer wartet, bekommt `not-sent` (der Aufruf ging nie hinaus).
    queueMicrotask(() => {
      for (const check of [...awaiting]) check()
    })
  }

  /**
   * Die Verbindung des Hosts, höchstens `ms` gewartet, solange `wanted` gilt; ohne bis dahin, nach dem Abbau oder wenn
   * `wanted` nicht mehr gilt, `undefined`.
   */
  function connected(ms: number, wanted: () => boolean): Promise<Connection | undefined> {
    if (connection || disposed) return Promise.resolve(connection)
    return new Promise((resolve) => {
      const done = (to: Connection | undefined) => {
        clearTimeout(timer)
        awaiting.delete(check)
        resolve(to)
      }
      const check = () => {
        if (disposed || !wanted()) done(undefined)
        else if (connection) done(connection)
      }
      const timer = setTimeout(() => done(undefined), ms)
      awaiting.add(check)
    })
  }

  /**
   * Gibt den Aufruf an den Port und wartet höchstens `ms` auf `reply`; `settleAll` beendet ihn mit `not-running`.
   * Wirft der Port beim Senden (Verbindung eben zu), ging nichts hinaus: `unsent`.
   */
  function sent<U>(
    to: Connection,
    channel: string,
    payload: (call: number) => unknown,
    ms: number,
    unsent: U
  ): Promise<Answer | U> {
    const call = nextCall++
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        pending.delete(call)
        resolve({ reason: 'timeout' })
      }, ms)
      pending.set(call, { resolve, timer })
      try {
        to.send(channel, payload(call))
      } catch {
        clearTimeout(timer)
        pending.delete(call)
        resolve(unsent)
      }
    })
  }

  function settleAll(): void {
    for (const [call, { resolve, timer }] of pending) {
      clearTimeout(timer)
      pending.delete(call)
      resolve(notRunning)
    }
  }

  // Freigaben gelten nur in dieser Host-Verbindung. Verdrängung verlangt erneut Zustimmung.
  const permissions = new Map<string, 'pending' | 'allowed'>()
  const scopeKey = (key: string, level: InterceptLevel, environment: string, run: string) =>
    JSON.stringify([key, level, environment, run])
  function stop(outcome: 'ended' | 'unknown' = 'ended'): void {
    clearInterval(pinger)
    pinger = undefined
    permissions.clear()
    connection = undefined
    const stopped = current
    current = undefined
    stopped?.finish?.(outcome)
    stopped?.handle.dispose()
    settleAll()
    partsChanged()
  }

  /** Merkt den Fehlschlag der Instanz `key` mit dem Code, der scheiterte; das Fenster erfährt es leise. */
  function record(key: string, reason: FailureReason, code: string | undefined): void {
    failures.set(key, { reason, code })
    options.notify(key, reason)
  }

  /** Schaltet die Instanz `key` ab, mit Grund und dem Code, der scheiterte. */
  function fail(key: string, reason: FailureReason): void {
    ran.delete(key)
    reloaded.delete(idOfInstance(key))
    record(key, reason, current?.parts.find((one) => one.key === key)?.code)
    // Wer sie braucht, startete der Host nicht (Q22): ohne Neustart aus der Menge, wie sie jetzt gälte.
    if (current) current.parts = ordered(current.parts.filter((one) => one.key !== key))
    partsChanged()
  }

  const ordered = (parts: readonly MainPart[]) => hostOrder(parts, options.core?.() ?? [])

  /** Aus und wieder ein, oder neuer Code (anderer Hash): Der Fehlschlag gilt nicht mehr. */
  function forgetChanged(parts: readonly MainPart[]): void {
    for (const [key, { code }] of failures) {
      const now = parts.find((one) => one.key === key)?.code
      if (options.isOff(idOfInstance(key)) || (now !== undefined && code !== undefined && now !== code))
        failures.delete(key)
    }
  }

  /** Größer als der Vertrag trägt: Diese ist load-failed, statt dass der Host gar keine bekommt. */
  function failOversized(parts: readonly MainPart[]): void {
    for (const { key, code } of parts)
      if (code.length > MAIN_PART_CHARS && !failures.has(key)) record(key, 'load-failed', code)
  }

  /**
   * Nicht im Register (erweiterungen/19, `registerUserExtensions`): Ein Name, den schon der Kern trägt, schaltet auch
   * den Haupt-Teil ab, mit demselben Grund wie im Fenster.
   */
  function failUnregistered(parts: readonly MainPart[]): void {
    const { failed } = registerUserExtensions(parts)
    for (const { key, code } of parts) {
      // Ein ungültiges Manifest meldet schon der Lader; neu ist hier nur die Kollision mit dem Kern.
      if (failed.get(key) === 'name-conflict' && !failures.has(key)) record(key, 'name-conflict', code)
    }
  }

  async function wanted(): Promise<readonly MainPart[]> {
    if (safeMode || disposed) return []
    const parts = await options.parts()
    if (disposed) return []
    const switchedOn = parts.filter(({ id }) => !options.isOff(id))
    required = ordered(switchedOn).map(({ key, id, manifest }) => ({
      key,
      manifest,
      scope: key === id ? null : options.environmentOf?.(key)
    }))
    forgetChanged(parts)
    failOversized(parts)
    failUnregistered(switchedOn)
    return ordered(switchedOn.filter(({ key }) => !failures.has(key)))
  }

  function start(parts: readonly MainPart[]): void {
    lastEntered = undefined
    const handle = options.start()
    const started = { handle, parts, finish: options.runtime?.('host') }
    current = started
    partsChanged()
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
    stop('unknown')
    const reason = slowConsumer ? 'too-slow' : 'crashed'
    if ((slowConsumer ? slow : crashes).tooOften())
      for (const { key, code } of blamed ? parts.filter((one) => one.key === blamed) : parts) record(key, reason, code)
    await refresh()
  }

  async function apply(): Promise<void> {
    const parts = await wanted()
    if (disposed) return
    if (current && signature(current.parts) === signature(parts)) {
      // Kein neuer Host: Das Neuladen gilt nicht für einen späteren Neustart aus anderem Grund.
      reloaded.clear()
      return
    }
    // Was nicht mehr dabei ist (aus, fehlgeschlagen, Ordner zu), startet beim nächsten Mal wieder erst bei Gebrauch.
    for (const key of [...ran]) if (!parts.some((one) => one.key === key)) ran.delete(key)
    for (const id of [...reloaded]) if (!parts.some((one) => one.id === id)) reloaded.delete(id)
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

  /** Fragt den Eingreifer der Instanz `key`; ohne Antwort in der Frist, ohne Host oder bei einem Fehler ein Absturz. */
  function intercept(key: string, level: InterceptLevel, step: RunStep | TaskStep): Promise<InterceptReply> {
    const part = current?.parts.find((one) => one.key === key)
    const sender = connection
    // Ein Entzug gilt schon vor dem nächsten Abgleich der laufenden Haupt-Teile.
    const active = () =>
      part &&
      connection === sender &&
      current?.parts.includes(part) &&
      !options.isOff(part.id) &&
      (options.mayIntercept?.(part, step.environment) ?? part.key === part.id)
    const scope = scopeKey(key, level, step.environment, step.run)
    const revoked = () => {
      if (sender === connection) permissions.delete(scope)
      return { failure: 'crash' } as const
    }
    if (!connection || !active() || level !== step.level) return Promise.resolve(revoked())
    if (permissions.get(scope) !== 'allowed') {
      if (permissions.size >= 4096) permissions.delete(permissions.keys().next().value ?? '')
      permissions.set(scope, 'pending')
      return Promise.resolve({ failure: 'permission' })
    }
    const payload = (call: number) => ({ call, key, level, step })
    return sent(connection, extensionHost.intercept.channel, payload, INTERCEPT_MS, notRunning).then(
      (answer): InterceptReply => {
        if (!active() || permissions.get(scope) !== 'allowed') return revoked()
        if ('output' in answer) return { answer: answer.output }
        return { failure: answer.reason === 'timeout' ? 'timeout' : 'crash' }
      }
    )
  }

  function interceptors(): readonly Interceptor[] {
    return required.flatMap(({ key, manifest, scope }) =>
      (['run', 'task'] as const).flatMap((level) => {
        const declared = manifest.intercepts[level]
        if (!declared) return []
        const handle = (step: RunStep | TaskStep) => intercept(key, level, step)
        // Die Zuordnung bleibt auch beim Hostwechsel erhalten. Eine unbekannte
        // Herkunft ist keine profilweite Erlaubnis.
        const target = scope === null ? {} : { appliesTo: (environment: string) => scope === environment }
        const sender = connection
        function authorize(environment: string, run: string) {
          const id = scopeKey(key, level, environment, run)
          if (!sender || sender !== connection || permissions.get(id) !== 'pending') return false
          permissions.set(id, 'allowed')
          return true
        }
        return [{ id: key, level, reasons: declared.reasons, handle, authorize, ...target }]
      })
    )
  }

  return {
    safeMode,
    refresh,
    interceptors,
    isCurrent: (sender) => sender === connection && !sender.isClosed(),
    opened(opened) {
      if (opened.kind !== 'extension-host' || !current) return
      if (opened !== connection) permissions.clear()
      connection = opened
      watch()
      for (const check of [...awaiting]) check()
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
      reloaded.add(id)
      for (const key of [...failures.keys()]) if (idOfInstance(key) === id) failures.delete(key)
    },
    parts: async () => current?.parts ?? [],
    startsAtOnce: (part) =>
      ran.has(part.key) ||
      reloaded.has(part.id) ||
      (part.manifest.activation.events.includes('environment.opened') &&
        (options.environmentOpen?.(part.key) ?? false)),
    enter(key) {
      lastEntered = key
      ran.add(key)
    },
    failed: fail,
    reply(call, answer, sender) {
      if (sender && sender !== connection) return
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
      const payload = (call: number) => ({ call, key, name, input })
      return sent(connection, extensionHost.called.channel, payload, HOST_TIMING.callMs, notRunning)
    },
    async callCapability(key, capability, method, input) {
      const runs = () => key !== undefined && (current?.parts.some((one) => one.key === key) ?? false)
      if (!runs()) return notSent
      const to = await connected(HOST_ACTIVATE_MS, runs)
      // Während des Wartens kann die Instanz aus der Menge gefallen oder der Host beendet sein (`connection` leer
      // oder schon eine andere): nichts an eine alte Verbindung.
      // Eine Verbindung, die schon zu ist, bekäme nichts: Der Aufruf ginge nie hinaus.
      if (!to || to !== connection || !runs() || to.isClosed()) return notSent
      const payload = (call: number) => ({ call, key, capability, method, input })
      return sent(to, extensionHost.capability.channel, payload, HOST_ACTIVATE_MS, notSent)
    },
    onParts(listener) {
      partsListeners.add(listener)
      return { dispose: () => void partsListeners.delete(listener) }
    },
    dispose() {
      disposed = true
      required = []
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
