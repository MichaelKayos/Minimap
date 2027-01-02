/**
 * Status und Ort der Sessions, normalerweise alle 2 Sekunden aus `claude agents --json`. Dazu,
 * was über Sessions ohne Transkript nur dort steht. Woher eine interaktive
 * Session kommt, sagt die Datei zu ihrem Prozess.
 */
import type { SessionLocation } from '../../shared/session'
import {
  track,
  visibleState,
  type Activity,
  type ListedDetails,
  type ListedNow,
  type TrackedActivity
} from '../../shared/sessions/listed-activity'
import type { AttachId, ClaudeCli, ListedAgent } from '../ports/claude-cli'
import { ACTIVE_POLL_MS, nextPollInMs } from '../../shared/sessions/poll-interval'
import { timeOperation } from '../../shared/util/timing'
import type { ClaudeData } from '../ports/claude-data'
import type { Logger } from '../ports/logger'
import { FIRST_ACCOUNT } from '../../shared/accounts/account'
import { failureOf } from '../../shared/failure'
import { accountGaps, listingNotes, type StatusGaps } from './account-gaps'
import { createDeviationLog } from './deviation-log'
import type { SessionEventSource } from './session-events'
import { sessionChanges } from '../../shared/sessions/session-changes'
import type { SessionId } from '../../shared/brands'
import type { pendingBackground } from './background-writer'

/** Nach so vielen Fehlern am Stück ist der alte Stand zu alt, um ihn zu zeigen. */
const MAX_FAILURES = 5

/** Wo eine Session für das Fortsetzen steht. */
export type Whereabouts =
  /** Sie läuft. Ohne `location` ist ihre Art unbekannt. */
  | { running: true; location?: SessionLocation | undefined }
  /** Sie läuft nicht. `stoppedAttachId` hat sie, wenn sie im Hintergrund gestoppt wurde. */
  | { running: false; stoppedAttachId?: AttachId | undefined }

export interface ActivityWatch {
  /** Hat eine Abfrage gelungen, gilt ihr Stand noch? Vorher ist über keine Session etwas bekannt. */
  known(): boolean
  /** Was über die Sessions gerade nicht bekannt ist. */
  gaps(): StatusGaps
  /**
   * Eine nicht gelistete Session ist beendet. Ohne eine gelungene Abfrage ist
   * über keine Session etwas bekannt.
   */
  activityOf(sessionId: SessionId): Activity
  /**
   * Fragt dafür neu ab; gleichzeitige Anfragen teilen sich eine Abfrage.
   * `undefined`: Die Session läuft nicht. Die volle ID nimmt `claude attach`
   * nicht, und eine beendete würde es fortsetzen. Darum gilt `attachId` von
   * hier.
   */
  listedNow(sessionId: SessionId): Promise<ListedNow | undefined>
  /**
   * Wie `listedNow`, aber mit einer Abfrage, die erst jetzt beginnt. Nötig,
   * bevor die App etwas tut, was nur bei genau diesem Stand sicher ist.
   */
  listedAfresh(sessionId: SessionId): Promise<ListedNow | undefined>
  /** Fragt dafür neu ab, die laufenden Sessions zuletzt. */
  whereabouts(sessionId: SessionId): Promise<Whereabouts>
  /** Die volle ID zur ID für `claude attach`. Fragt dafür neu ab. */
  sessionIdOf(attachId: string): Promise<SessionId | undefined>
  detailsOf(sessionId: SessionId): ListedDetails
  /**
   * Der früheste Start, den eine Abfrage seit dem Start der App genannt hat.
   * Er bleibt auch nach dem Ende der Session.
   */
  firstStartOf(sessionId: SessionId): number | undefined
  /** Alle gelisteten Sessions des Rechners aus der letzten Abfrage, nach der ID der Session. */
  listed(): [SessionId, ListedDetails][]
  /** Die gelisteten Sessions im Hintergrund, nach der ID der Session. */
  inBackground(): [SessionId, ListedDetails][]
  /**
   * Nach `/clear` läuft eine Session im Hintergrund unter neuer ID weiter, mit
   * derselben ID für `claude attach`. Kein Transkript vermerkt das. Zur neuen
   * ID die alte, wie die Abfragen seit dem Start der App es gesehen haben.
   */
  clearedFrom(sessionId: SessionId): SessionId | undefined
  /**
   * Startet der Prozess einer fortgesetzten Session (`claude --bg --resume` oder
   * das Wecken durch `claude attach`), nennt `claude agents` ihn einige Sekunden
   * unter einer anderen Session-ID mit derselben ID für `claude attach`
   * (beobachtet mit 2.1.340 und 2.1.341 unter Windows). So ein Eintrag zählt
   * nicht als eigene Session, auch nicht als `/clear`: bis eine Abfrage den
   * Prozess unter `sessionId` nennt, höchstens `STARTING_HOLD_MS`.
   */
  holdStarting(attachId: AttachId, sessionId: SessionId): void
  /**
   * Nach dem Ende eines `attach` zeigt der bisherige Stand vielleicht noch eine
   * Session, die gerade beendet wurde. Darum fehlt ihr Ort, bis eine Abfrage
   * gelingt, die erst danach begonnen hat. So hängt sich kein Fenster nach
   * altem Stand neu an.
   */
  forgetLocation(sessionId: SessionId): void
  /**
   * Beendet die Abfrage mit dem Abbau (architecture/81): Der geplante Lauf entfällt,
   * und ein laufender plant danach keinen neuen und meldet nichts mehr.
   */
  dispose(): void
  /**
   * Ein Ereignis der Transkript- oder Job-Dateien oder des Fokus: Die nächste
   * Abfrage folgt früh, nie häufiger als mit Fokus (`poll-interval.ts`).
   */
  wake(): void
}

/**
 * Fragt laufend ab, solange `wanted` das sagt, und meldet mit `changed` jede
 * Änderung an Status oder Ort. Die nächste Abfrage beginnt erst, wenn die
 * vorige fertig ist. Was `openInApp` nennt, hat den Ort *App*. Wie bald die
 * nächste folgt, entscheidet `nextPollInMs` nach `focused`, der letzten
 * Änderung und `wake()`. `onCleared` hört, sobald eine Abfrage eine Session nach
 * `/clear` unter neuer ID sieht (`clearedFrom`), noch bevor ein Fenster davon weiß.
 */
/** So lange höchstens gilt ein Eintrag einer startenden Session als vorläufig (`holdStarting`). */
export const STARTING_HOLD_MS = 60_000

/** Mehrere Session-IDs zur selben Attach-ID sind kein eindeutiger Beleg für einen Wechsel. */
function byAttachId(snapshot: Map<SessionId, TrackedActivity>): Map<string, SessionId | undefined> {
  const owners = new Map<string, SessionId | undefined>()
  for (const [sessionId, { attachId }] of snapshot) {
    if (attachId) owners.set(attachId, owners.has(attachId) ? undefined : sessionId)
  }
  return owners
}

export function watchActivity(
  sources: {
    cli: Pick<ClaudeCli, 'listAgents' | 'accountOf'>
    background?: ReturnType<typeof pendingBackground>
    data: Pick<ClaudeData, 'readHostApp'>
    log: Pick<Logger, 'error' | 'info'>
    /** Bekommt jede Änderung an Status und Liste; `session.*` entstehen dort (session-ereignisse/01). */
    checked?(): void
    events?: Pick<SessionEventSource, 'cliChanged' | 'polling' | 'processes'> | undefined
  },
  wanted: () => boolean,
  changed: () => void,
  openInApp: (sessionId: SessionId) => boolean,
  isStopping: (sessionId: SessionId) => boolean,
  focused: () => boolean = () => true,
  onCleared: (sessionId: SessionId, movedTo: SessionId) => void = () => {}
): ActivityWatch {
  /** Die gelisteten Sessions. `undefined`, solange nichts bekannt ist. */
  let sessions: Map<SessionId, TrackedActivity> | undefined
  /** Der Stand, gegen den `report` zuletzt verglich. */
  let reported: Map<SessionId, TrackedActivity> | undefined

  /** Gibt der Quelle der Ereignisse, was sich seit dem letzten Vergleich an Status und Liste geändert hat. */
  function report(current?: (id: SessionId) => boolean): void {
    const changes = sessionChanges(reported, sessions)
    reported = sessions
    if (disposed) return
    const unread = sessions && gaps.of(sessions)
    for (const change of changes) {
      // Antwortet das Konto der Session nicht, ist sie nicht beendet, nur unbekannt.
      if (change.kind === 'ended' && gaps.unknown(change.sessionId, unread)) continue
      if (current && !current(change.sessionId)) continue
      sources.events?.cliChanged(change, sessions?.get(change.sessionId)?.cwd)
    }
  }
  /** Nach der ID der Session ihr frühester bekannter Start. */
  const firstStarts = new Map<SessionId, number>()
  /** Fehlgeschlagene Abfragen am Stück. */
  let failures = 0
  /** Mindestens eine Abfrage ist gelungen. */
  let answered = false
  /** Sessions, deren Ort veraltet ist, mit dem Zeitpunkt, seit dem er das ist. */
  const forgotten = new Map<SessionId, number>()

  /** Nach der neuen ID die alte, für Sessions im Hintergrund nach `/clear`. */
  const cleared = new Map<SessionId, SessionId>()
  /** Die alten IDs davon, solange sie nicht wieder gelistet sind. */
  const clearedAway = new Set<SessionId>()
  /**
   * Ein letzter eindeutiger Besitzer je Attach-ID, auch über Lücken hinweg.
   * Eine fehlende Zeile sagt nichts über eine alte PTY oder offene Freigabe.
   */
  const attachOwners = new Map<string, SessionId>()
  /** Das alte `attach` einer Session nach `/clear` zeigt schon die neue ID. Für die alte zählt es nicht mehr. */
  const inApp = (sessionId: SessionId): boolean => !clearedAway.has(sessionId) && openInApp(sessionId)

  /** Nach der ID für `claude attach` die Session, die gerade startet, bis wann (`holdStarting`). */
  const starting = new Map<AttachId, { sessionId: SessionId; until: number }>()
  /** Die zuletzt abgeschlossene gültige Abfrage, einschließlich der Abfragen für Attach und Resume. */
  let latest: { order: number; snapshot: Map<SessionId, TrackedActivity> } | undefined
  let queryOrder = 0

  /** Die laufende Abfrage vor dem Anhängen oder Beenden. */
  let attachQuery: Promise<Map<SessionId, TrackedActivity>> | undefined
  /** Der geplante nächste Lauf von `poll`. */
  let nextPoll: NodeJS.Timeout | undefined
  /** Nach `dispose`: keine Abfrage und keine Meldung mehr. */
  let disposed = false
  /** Beginn des letzten Laufs von `poll`. */
  let lastPollAt = Date.now()
  /** Seit wann sich der sichtbare Stand nicht änderte. */
  let changedAt = lastPollAt
  /** Ein Ereignis, das der laufende oder nächste Lauf noch nicht kennt. */
  let event = false
  let polling = false
  /** Der Zeitpunkt, zu dem `nextPoll` ausläuft. */
  let nextPollAt = Infinity

  /** Klärt, was diese Abfrage neu weiß. `true`, wenn etwas davon veraltet war. */
  function settle(startedAt: number): boolean {
    const settled = [...forgotten].filter(([, since]) => since < startedAt)
    for (const [sessionId] of settled) forgotten.delete(sessionId)
    return settled.length > 0
  }

  const deviations = createDeviationLog(sources.log)
  const gaps = accountGaps(sources.cli)
  const list = async (includeStopped = false, notes = listingNotes()): Promise<ListedAgent[]> => {
    const agents = await timeOperation('claude.agents', () =>
      sources.cli.listAgents({
        includeStopped,
        onUnreadable(count, account = FIRST_ACCOUNT.id) {
          deviations.noteUnreadable(count)
          if (count > 0) notes.unreadable.add(account)
        },
        onUnreadAccount: (account) => void notes.unread.add(account),
        onAccountFailure: (account, failure) => void notes.failures.set(account, failure)
      })
    )
    deviations.noteListed(agents)
    return agents
  }

  /** Je Prozess ändert sich das nicht. Darum liest die App es nur einmal. */
  async function withHostApp(
    listed: ListedAgent,
    tracked: TrackedActivity,
    previous: TrackedActivity | undefined
  ): Promise<TrackedActivity> {
    const { pid } = listed
    if (tracked.location !== 'terminal' || typeof pid !== 'number') return tracked
    if (previous?.hostAppOfPid === pid) {
      return { ...tracked, hostApp: previous.hostApp, hostAppOfPid: pid }
    }
    const hostApp = await sources.data.readHostApp(pid, listed.sessionId)
    if (hostApp === undefined) return tracked
    return { ...tracked, hostApp: hostApp ?? undefined, hostAppOfPid: pid }
  }

  async function query(startedAt: number, notes = listingNotes()): Promise<Map<SessionId, TrackedActivity>> {
    const order = ++queryOrder
    const valid = sources.events?.polling?.()
    const newer = () => (latest && latest.order > order ? latest.snapshot : undefined)
    try {
      const agents = await list(false, notes)
      const current = newer()
      if (current) return current
      const released = confirmedStarts(agents)
      const found = gaps.keep(await trackedAgents(agents, released, startedAt), notes, sessions, answered)
      const later = newer()
      if (later) return later
      if (!disposed) sources.events?.processes?.(agents, valid, found)
      return acceptSnapshot(order, found, released)
    } catch (error) {
      const current = newer()
      if (current) return current
      throw error
    }
  }

  /** Diese Prüfungen sind zunächst nur Belege. Ein überholtes Ergebnis darf keinen Start freigeben. */
  function confirmedStarts(agents: ListedAgent[]): typeof starting {
    const released: typeof starting = new Map()
    const now = Date.now()
    for (const [attachId, held] of starting) {
      if (
        now >= held.until ||
        agents.some(
          (listed) =>
            listed.attachId === attachId && listed.sessionId === held.sessionId && typeof listed.pid === 'number'
        )
      )
        released.set(attachId, held)
    }
    return released
  }

  async function trackedAgents(agents: ListedAgent[], released: typeof starting, startedAt: number) {
    const visible = agents.filter(({ attachId, sessionId }) => {
      const held = attachId && !released.has(attachId) && starting.get(attachId)
      return !held || held.sessionId === sessionId
    })
    return new Map(
      await Promise.all(
        visible.map(async (listed) => {
          const previous = sessions?.get(listed.sessionId)
          const tracked = track(listed, previous, startedAt)
          return [listed.sessionId, await withHostApp(listed, tracked, previous)] as const
        })
      )
    )
  }

  function acceptSnapshot(order: number, found: Map<SessionId, TrackedActivity>, released: typeof starting) {
    if (disposed) return found
    for (const [attachId, hold] of released) if (starting.get(attachId) === hold) starting.delete(attachId)
    latest = { order, snapshot: found }
    noteCleared(found)
    for (const [sessionId, { runningSince }] of found) {
      if (runningSince === undefined) continue
      firstStarts.set(sessionId, Math.min(runningSince, firstStarts.get(sessionId) ?? Infinity))
    }
    return found
  }

  /** Dieselbe ID für `claude attach` unter neuer ID: Die alte läuft nicht mehr. */
  function noteCleared(found: Map<SessionId, TrackedActivity>): void {
    for (const [attachId, sessionId] of byAttachId(found)) {
      if (sessionId === undefined) continue
      const earlier = attachOwners.get(attachId)
      attachOwners.set(attachId, sessionId)
      clearedAway.delete(sessionId)
      if (!earlier || earlier === sessionId || found.has(earlier)) continue
      cleared.set(sessionId, earlier)
      clearedAway.add(earlier)
      onCleared(earlier, sessionId)
    }
    for (const [sessionId, { attachId }] of found) {
      if (!attachId) clearedAway.delete(sessionId)
      else if (clearedAway.has(sessionId)) found.delete(sessionId)
    }
  }

  async function listedNow(sessionId: SessionId): Promise<ListedNow | undefined> {
    let shared = attachQuery
    if (!shared) {
      shared = attachQuery = query(Date.now()).finally(() => {
        if (attachQuery === shared) attachQuery = undefined
      })
    }
    const snapshot = await shared
    gaps.refuse(sessionId, gaps.of(snapshot))
    const listed = snapshot.get(sessionId)
    if (!listed) return undefined
    const { status, location, hostApp, name, attachId, hasProcess, endedAsking, cwd } = listed
    const { runningSince } = listed
    const known = {
      status,
      location,
      hostApp,
      name,
      attachId,
      hasProcess,
      ...(runningSince !== undefined && { runningSince })
    }
    return { ...known, ...(endedAsking && { endedAsking }), ...(cwd && { cwd }) }
  }

  function detailsOf(sessionId: SessionId): ListedDetails {
    const { cwd, runningSince, name } = sessions?.get(sessionId) ?? {}
    return { cwd, runningSince, name }
  }

  /** Wann der nächste Lauf beginnt, in Millisekunden ab jetzt. */
  function delayNow(): number {
    const now = Date.now()
    // Wirft `focused`, gilt der Fokus als gegeben: lieber zu oft als einen Status zu spät.
    let hasFocus = true
    try {
      hasFocus = focused()
    } catch (error) {
      sources.log.error('Fokus der Fenster abfragen', error)
    }
    if (!event && failures >= MAX_FAILURES)
      return Math.max(0, Math.min(60_000, (failures - MAX_FAILURES + 1) * 5000) - (now - lastPollAt))
    return nextPollInMs({ focused: hasFocus, quietForMs: now - changedAt, sinceLastPollMs: now - lastPollAt, event })
  }

  function schedule(delay: number): void {
    clearTimeout(nextPoll)
    nextPollAt = Date.now() + delay
    nextPoll = setTimeout(() => void poll(), delay)
  }

  async function poll(): Promise<void> {
    const startedAt = Date.now()
    lastPollAt = startedAt
    event = false
    polling = true
    try {
      await pollOnce(startedAt)
      if (!disposed) sources.checked?.()
    } catch (error) {
      // Ein Wurf außerhalb der Abfrage selbst, etwa beim Melden (A14).
      sources.log.error('Status der Sessions verarbeiten', error)
    } finally {
      polling = false
      // Der nächste Lauf ist immer geplant, bis zum Abbau.
      const elapsed = Date.now() - startedAt
      // Nach langsamen Starts bekommt die CLI eine Pause. Sonst laufen auf Windows
      // bei Abfragen über dem Intervall ständig neue Prozesse direkt hintereinander.
      const rest = Math.min(ACTIVE_POLL_MS, Math.ceil(elapsed / 3))
      if (!disposed) schedule(Math.max(delayNow(), rest))
    }
  }

  async function pollOnce(startedAt: number): Promise<void> {
    const before = visibleState(sessions)
    if (!wanted()) {
      // Nach einer Pause wäre der alte Stand falsch; auch als Vergleich für die Ereignisse.
      sessions = undefined
      gaps.paused()
      reported = undefined
      forgotten.clear()
    } else {
      const current = sources.events?.polling?.()
      const settled = await refresh(startedAt)
      report(current)
      // Auch bei gleichem Stand: Der vergessene Ort gilt wieder. Nach dem Abbau hört niemand mehr.
      const different = visibleState(sessions) !== before
      if (different) changedAt = Date.now()
      if (!disposed && (settled || different)) changed()
    }
  }

  /** Fragt den Stand ab. `true`: Ein vergessener Ort gilt wieder. */
  async function refresh(startedAt: number): Promise<boolean> {
    const notes = listingNotes()
    try {
      const reconcile = sources.background?.begin()
      sessions = await query(startedAt, notes)
      answered = true
      if (!disposed && reconcile) await reconcile(sessions, () => list(true))
      failures = 0
      return settle(startedAt)
    } catch (error) {
      failures += 1
      // Nur der erste Fehler einer Reihe, sonst alle 2 Sekunden einer.
      if (failures === 1) sources.log.error('Status der Sessions abfragen', error)
      gaps.allFailed(notes, failureOf(error))
      if (failures >= MAX_FAILURES) sessions = undefined
      // Bis dahin bleibt der alte Stand. Die Zeit für *frei* beginnt neu.
      for (const activity of sessions?.values() ?? []) delete activity.idleSince
      return false
    }
  }

  void poll()

  return {
    known: () => sessions !== undefined,
    gaps: () => gaps.state(sessions, answered),
    activityOf(sessionId) {
      const activity = sessions?.get(sessionId)
      const known: Activity =
        sessions && !activity && !gaps.unknown(sessionId, gaps.of(sessions))
          ? { status: 'ended', location: 'nowhere' }
          : {
              status: activity?.status,
              location: activity?.location,
              hostApp: activity?.hostApp,
              waitingFor: activity?.waitingFor
            }
      // Während des Beendens fehlt der Ort: So hängt sich kein Fenster an.
      if (isStopping(sessionId)) return { ...known, location: undefined, hostApp: undefined }
      // Die Host-App gehört zum Ort *Terminal*. Mit einem anderen Ort fällt sie weg.
      if (inApp(sessionId)) return { ...known, location: 'app', hostApp: undefined }
      if (!forgotten.has(sessionId)) return known
      return { ...known, location: undefined, hostApp: undefined }
    },
    listedNow,
    listedAfresh(sessionId) {
      attachQuery = undefined
      return listedNow(sessionId)
    },
    async whereabouts(sessionId) {
      // `--all` nennt auch beendete Sessions im Hintergrund. Der Eintrag bleibt
      // dort, während dieselbe Session woanders wieder läuft. Ob sie läuft, sagt
      // darum nur die Liste ohne `--all`.
      const notes = listingNotes()
      const all = await list(true, notes)
      gaps.refuse(sessionId, notes.unread)
      const snapshot = await query(Date.now())
      gaps.refuse(sessionId, gaps.of(snapshot))
      const running = snapshot.get(sessionId)
      // Das Anhängen danach darf keine ältere Abfrage mitbenutzen.
      attachQuery = undefined
      if (running) return { running: true, location: running.location }
      const stopped = all.find(
        (listed) => listed.sessionId === sessionId && listed.kind === 'background' && listed.attachId
      )
      return { running: false, stoppedAttachId: stopped?.attachId }
    },
    async sessionIdOf(attachId: string) {
      // Nicht die laufende Abfrage: Sie kann älter als die Session sein.
      const current = sources.events?.polling?.()
      const reconcile = sources.background?.discovery(attachId)
      const listed = await query(Date.now())
      // Auch das Anhängen danach darf keine ältere Abfrage mehr mitbenutzen.
      attachQuery = undefined
      // Ein kurzer Auftrag kann vor dem nächsten Takt enden. Erst den frischen
      // Stand sichtbar machen, dann die zugehörige Startreservierung abgeben.
      if (reconcile && !disposed && latest?.snapshot === listed) {
        sessions = listed
        report(current)
        await reconcile(listed, () => list(true))
        if (!disposed) changed()
      }
      return byAttachId(listed).get(attachId)
    },
    detailsOf,
    clearedFrom: (sessionId) => cleared.get(sessionId),
    holdStarting(attachId, sessionId) {
      starting.set(attachId, { sessionId, until: Date.now() + STARTING_HOLD_MS })
    },
    firstStartOf: (sessionId) => firstStarts.get(sessionId),
    listed: () => [...(sessions?.keys() ?? [])].map((sessionId) => [sessionId, detailsOf(sessionId)]),
    inBackground: () =>
      [...(sessions ?? [])]
        .filter(([, { location }]) => location === 'background')
        .map(([sessionId]) => [sessionId, detailsOf(sessionId)]),
    forgetLocation(sessionId) {
      // Auch das Anhängen danach darf keine ältere Abfrage mitbenutzen.
      attachQuery = undefined
      forgotten.set(sessionId, Date.now())
    },
    dispose() {
      disposed = true
      clearTimeout(nextPoll)
      attachOwners.clear()
      deviations.writeTotals()
    },
    wake() {
      if (disposed) return
      event = true
      // Läuft eine Abfrage, plant ihr Ende den Rest. Sonst nur früher, nie später.
      if (polling) return
      const delay = delayNow()
      if (Date.now() + delay < nextPollAt) schedule(delay)
    }
  }
}
