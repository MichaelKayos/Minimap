import * as v from 'valibot'
import { providerOfInstance } from '../../shared/accounts/instance'
import { latestWindows, reachedLimit, type AccountLimits } from '../../shared/accounts/limit'
import { instanceId } from '../../shared/sessions/provider-target'
import type { AccountLimit, LimitReport, ProviderQuota, QuotaAge, QuotaWindow } from '../../shared/provider-quota'
import { createSerially, type Serially } from '../../shared/util/serially'
import type { AccountQuota } from '../ports/account-quota'
import type { Disposable } from '../ports/disposable'

type Id = ProviderQuota['instanceId']
type Entry = { at: number; windows: QuotaWindow[] }
type Source = ReturnType<typeof cached>
const lifetime = 5 * 60000
/** So lange gilt eine leere Antwort und, für `recent`, jede: Schnelle Turns starten so höchstens eine CLI je Minute. */
const short = 60000

function fresh(windows: QuotaWindow[]) {
  return windows.filter((w) => !w.resetsAt || w.resetsAt > Date.now())
}

/** Ob ein gelesener Stand für die Anfrage noch reicht; zwei Sekunden teilen sich auch manuelle Abfragen. */
function reusable({ at, windows }: Entry, valid: QuotaWindow[], wanted: QuotaAge) {
  const age = Date.now() - at
  if (age < 2000) return true
  if (wanted === 'now' || valid.length !== windows.length) return false
  return age < (wanted === 'cached' && windows.length ? lifetime : short)
}

/** `queue`: Konten desselben Anbieters lesen nacheinander, damit nicht je Konto zugleich eine CLI startet. */
function cached(source: AccountQuota, appSignal: AbortSignal, queue: Serially, keep: (windows: QuotaWindow[]) => void) {
  const removed = new AbortController()
  const closed = AbortSignal.any([appSignal, removed.signal])
  let last: Entry | undefined
  let pending: Promise<QuotaWindow[]> | undefined
  async function fetchWindows() {
    if (closed.aborted) return []
    // Die Frist beginnt erst mit dem Lesen, nicht in der Schlange.
    const signal = AbortSignal.any([closed, AbortSignal.timeout(15000)])
    try {
      const windows = await Promise.race([
        source.read(signal),
        new Promise<QuotaWindow[]>((resolve) => signal.addEventListener('abort', () => resolve([]), { once: true }))
      ])
      if (signal.aborted) return []
      if (windows.length) keep(windows)
      return fresh(windows)
    } catch {
      return []
    }
  }
  function read(wanted: QuotaAge) {
    if (pending) return pending
    if (last) {
      const valid = fresh(last.windows)
      if (reusable(last, valid, wanted)) return Promise.resolve(valid)
    }
    pending = queue(providerOfInstance(source.id), fetchWindows).then((windows) => {
      last = { at: Date.now(), windows }
      pending = undefined
      return windows
    })
    return pending
  }
  return {
    read,
    reading: () => pending !== undefined,
    remove: () => removed.abort(),
    forget() {
      last = undefined
    }
  }
}

/**
 * Pro App teilen sich Fenster laufende Abfragen. Kein Kontoinhalt wird auf die Platte geschrieben. Jedes Konto ist eine
 * eigene Quelle mit eigenem Zwischenspeicher (mehrere-konten/09); weitere kommen und gehen mit `add` und `remove`.
 *
 * @param ownLogin - ob der Chat der Instanz eine eigene Anmeldung hat (Codex, D18): Seine Fenster zeigt dann nur
 *   `read`, solange das Konto keine nennt; über das Limit des Kontos sagen er und seine Meldungen nichts.
 */
export function createQuotaService(
  sources: readonly AccountQuota[],
  active: (id: string) => boolean,
  targets: () => Id[],
  chat: (id: Id) => QuotaWindow[],
  chatLimit: (id: Id) => LimitReport | undefined = () => undefined,
  ownLogin: (id: Id) => boolean = () => false
) {
  const lifetimeController = new AbortController()
  const queue = createSerially()
  const readers = new Map<Id, Source>()
  const optional = new Map<Id, Promise<boolean>>()
  /** Das zuletzt Gelesene je Instanz, auch nach dem Zurücksetzen und nach einer leeren Antwort. */
  const known = new Map<Id, QuotaWindow[]>()
  /** Seit wann die heutige Anmeldung gilt, sobald sie einmal wechselte; ältere Meldungen eines Chats zählen nicht. */
  const since = new Map<Id, number>()
  const fromChat = (id: Id) =>
    ownLogin(id) ? chat(id) : chat(id).filter(({ reportedAt }) => reportedAt >= (since.get(id) ?? 0))
  /** Was ein Turn ohne eigene Session über das Limit meldete, die jüngste Meldung je Instanz (mehrere-konten/10). */
  const reports = new Map<Id, LimitReport>()
  let started = false
  let afterRead = () => {}

  function add(source: AccountQuota) {
    const id = v.parse(instanceId, source.id)
    readers.set(
      id,
      cached(source, lifetimeController.signal, queue, (windows) => known.set(id, windows))
    )
    if (source.installed)
      optional.set(
        id,
        source.installed().catch(() => false)
      )
  }
  /** Ein entferntes Konto: Sein Stand fällt weg, eine laufende Abfrage bricht ab und ihre Antwort zählt nicht mehr. */
  function remove(removed: string) {
    const id = v.parse(instanceId, removed)
    readers.get(id)?.remove()
    readers.delete(id)
    known.delete(id)
    since.delete(id)
    reports.delete(id)
  }
  /** Der Ordner ist anders angemeldet (mehrere-konten/04, D14): Fenster und Limit der alten Anmeldung verfallen. */
  function forget(changed: string) {
    const id = v.parse(instanceId, changed)
    readers.get(id)?.forget()
    known.delete(id)
    reports.delete(id)
    since.set(id, Date.now())
    afterRead()
  }
  for (const source of sources) add(source)

  /** Die aktiven Instanzen, die Konten eines Anbieters beieinander in der Reihenfolge ihres Eintragens. */
  async function ids() {
    const ids = new Set(targets())
    for (const [id, installed] of optional) if (await installed) ids.add(id)
    const found = [...ids].filter(active)
    const providers = found.map(providerOfInstance)
    const place = (id: Id) => providers.indexOf(providerOfInstance(id))
    return found.toSorted((a, b) => place(a) - place(b))
  }
  /** Die zuletzt gelesenen Fenster, auch abgelaufene, mit ihrem `resetsAt`; fragt nichts ab (mehrere-konten/10). */
  function lastWindows(id: Id): QuotaWindow[] {
    const windows = latestWindows([...(known.get(id) ?? []), ...(ownLogin(id) ? [] : fromChat(id))])
    if (windows.length) known.set(id, windows)
    return windows
  }
  /** Das Limit einer Instanz nach dem zuletzt Gelesenen, für Kontozustand und Autopilot; fragt nichts ab. */
  const limitOf = (id: Id): AccountLimit | undefined => reached(id, reportOf(id))?.limit
  function reportOf(id: Id): LimitReport | undefined {
    const found = [reports.get(id), ownLogin(id) ? undefined : chatLimit(id)].filter(
      (one) => one && one.at >= (since.get(id) ?? 0)
    )
    return found.toSorted((a, b) => (b?.at ?? 0) - (a?.at ?? 0))[0]
  }
  const reached = (id: Id, report: LimitReport | undefined) =>
    reachedLimit({ windows: lastWindows(id), report }, Date.now())
  /** Dasselbe mit Zeiten für den Autopiloten, der über das Ende eines Limits selbst entscheidet. */
  function limitsOf(asked: string): AccountLimits {
    const id = v.parse(instanceId, asked)
    const report = reportOf(id)
    return {
      reached: reached(id, report),
      allowedAt: report && !report.limited ? report.at : undefined,
      since: since.get(id),
      reading: readers.get(id)?.reading() ?? false
    }
  }
  /** Die Meldung eines Turns über das Limit seines Kontos; fragt nichts ab. */
  function note(instance: string, report: LimitReport) {
    const id = v.safeParse(instanceId, instance)
    if (!id.success) return
    reports.set(id.output, report)
    afterRead()
  }

  const open = (id: Id) => !lifetimeController.signal.aborted && active(id)
  function reply(id: Id, account: QuotaWindow[] = []): ProviderQuota {
    const limit = limitOf(id)
    const state = { instanceId: id, ...(limit && { limit }) }
    if (account.length) return { ...state, source: 'account', windows: account }
    const recent = fromChat(id)
    return { ...state, source: recent.length ? 'chat' : 'unavailable', windows: recent }
  }
  async function read(id: Id, wanted: QuotaAge): Promise<ProviderQuota> {
    const empty: ProviderQuota = { instanceId: id, source: 'unavailable', windows: [] }
    if (!open(id)) return empty
    if (!targets().includes(id) && !(await optional.get(id))) return empty
    const reader = readers.get(id)
    const account = await reader?.read(wanted)
    afterRead()
    return open(id) && readers.get(id) === reader ? reply(id, account) : empty
  }
  async function start() {
    started = true
    await Promise.all([...readers.keys()].map((id) => read(id, 'cached')))
  }
  /** Ein Turn dieser Instanz endete. Ohne `start` (Lauf ohne Fenster) liest nichts. */
  function turnEnded(ended: string) {
    const id = v.safeParse(instanceId, ended)
    if (started && id.success) void read(id.output, 'recent')
  }
  return {
    add,
    remove,
    forget,
    ids,
    read,
    lastWindows,
    limitOf,
    limitsOf,
    note,
    /**
     * Der eine Zuhörer nach jedem Lesen und jeder Meldung: Ein Limit kann dazugekommen oder abgelaufen sein
     * (mehrere-konten/06). Für mehrere verteilt ihn `sharedQuota` in `src/main/app/quota-turns.ts`.
     */
    onRead(listener: () => void): Disposable {
      afterRead = listener
      return { dispose: () => void (afterRead = () => {}) }
    },
    start,
    turnEnded,
    dispose: () => lifetimeController.abort()
  }
}
