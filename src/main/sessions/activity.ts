/**
 * Status und Ort der Sessions, normalerweise alle 2 Sekunden aus `claude agents --json`. Dazu,
 * was über Sessions ohne Transkript nur dort steht. Woher eine interaktive
 * Session kommt, sagt die Datei zu ihrem Prozess.
 */
import type { HostApp, SessionLocation, SessionStatus } from '../../shared/session'
import type { AttachId, ClaudeCli, ListedAgent } from '../ports/claude-cli'
import { timeOperation } from '../../shared/timing'
import type { ClaudeData } from '../ports/claude-data'
import { logError } from '../logger'

const POLL_INTERVAL_MS = 2_000
/** So lange muss `idle` am Stück gemeldet werden, bis *frei* gilt. */
const FREE_AFTER_MS = 5_000
/** Nach so vielen Fehlern am Stück ist der alte Stand zu alt, um ihn zu zeigen. */
const MAX_FAILURES = 5

interface Activity {
  // Was sich nicht feststellen lässt, fehlt.
  status?: SessionStatus | undefined
  location?: SessionLocation | undefined
  hostApp?: HostApp | undefined
  /** Worauf eine Session wartet, die dich braucht, wie die CLI es sagt (`permission prompt`). */
  waitingFor?: string | undefined
}


/** Was die Liste außer Status und Ort über eine Session sagt. */
interface ListedDetails {
  cwd?: string | undefined
  /** Seit wann sie läuft, in Millisekunden seit 1970. */
  runningSince?: number | undefined
  /** Nur ein vergebener, nicht die kurze ID als Ersatz. */
  name?: string | undefined
}

interface TrackedActivity extends Activity, ListedDetails {
  attachId?: AttachId | undefined
  /** Der Prozess, für den `hostApp` gilt. Fehlt, solange es nicht zu lesen war. */
  hostAppOfPid?: number
  /** Seit wann ohne Unterbrechung `idle` gemeldet wird. */
  idleSince?: number | undefined
}

/** Wo eine Session für das Fortsetzen steht. */
export type Whereabouts =
  /** Sie läuft. Ohne `location` ist ihre Art unbekannt. */
  | { running: true; location?: SessionLocation | undefined }
  /** Sie läuft nicht. `stoppedAttachId` hat sie, wenn sie im Hintergrund gestoppt wurde. */
  | { running: false; stoppedAttachId?: AttachId | undefined }

/** Was eine neue Abfrage über eine laufende Session sagt. */
export interface ListedNow {
  status?: SessionStatus | undefined
  location?: SessionLocation | undefined
  hostApp?: HostApp | undefined
  /** Nur ein vergebener, wie in `ListedDetails`. */
  name?: string | undefined
  /** Die ID für `claude attach` und `claude stop`, nur im Hintergrund. */
  attachId?: AttachId | undefined
}

export interface ActivityWatch {
  /**
   * Eine nicht gelistete Session ist beendet. Ohne eine gelungene Abfrage ist
   * über keine Session etwas bekannt.
   */
  activityOf(sessionId: string): Activity
  /**
   * Fragt dafür neu ab; gleichzeitige Anfragen teilen sich eine Abfrage.
   * `undefined`: Die Session läuft nicht. Die volle ID nimmt `claude attach`
   * nicht, und eine beendete würde es fortsetzen. Darum gilt `attachId` von
   * hier.
   */
  listedNow(sessionId: string): Promise<ListedNow | undefined>
  /**
   * Wie `listedNow`, aber mit einer Abfrage, die erst jetzt beginnt. Nötig,
   * bevor die App etwas tut, was nur bei genau diesem Stand sicher ist.
   */
  listedAfresh(sessionId: string): Promise<ListedNow | undefined>
  /** Fragt dafür neu ab, die laufenden Sessions zuletzt. */
  whereabouts(sessionId: string): Promise<Whereabouts>
  /** Die volle ID zur ID für `claude attach`. Fragt dafür neu ab. */
  sessionIdOf(attachId: string): Promise<string | undefined>
  detailsOf(sessionId: string): ListedDetails
  /**
   * Der früheste Start, den eine Abfrage seit dem Start der App genannt hat.
   * Er bleibt auch nach dem Ende der Session.
   */
  firstStartOf(sessionId: string): number | undefined
  /** Die gelisteten Sessions im Hintergrund, nach der ID der Session. */
  inBackground(): [string, ListedDetails][]
  /**
   * Nach dem Ende eines `attach` zeigt der bisherige Stand vielleicht noch eine
   * Session, die gerade beendet wurde. Darum fehlt ihr Ort, bis eine Abfrage
   * gelingt, die erst danach begonnen hat. So hängt sich kein Fenster nach
   * altem Stand neu an.
   */
  forgetLocation(sessionId: string): void
}


function locationOf(kind: unknown): SessionLocation | undefined {
  if (kind === 'interactive') return 'terminal'
  if (kind === 'background') return 'background'
  return undefined
}

function track(
  listed: ListedAgent,
  previous: TrackedActivity | undefined,
  now: number
): TrackedActivity {
  const { attachId } = listed
  const named = typeof listed.name === 'string' && listed.name !== attachId
  const known = {
    location: locationOf(listed.kind),
    attachId,
    cwd: typeof listed.cwd === 'string' ? listed.cwd : undefined,
    runningSince: typeof listed.startedAt === 'number' ? listed.startedAt : undefined,
    name: named ? (listed.name as string) : undefined
  }
  const waitingFor = typeof listed.waitingFor === 'string' && listed.waitingFor.trim() ? listed.waitingFor.trim() : undefined
  if (listed.status === 'waiting') return { ...known, status: 'needs-you', waitingFor }
  if (listed.status === 'busy') return { ...known, status: 'running' }
  // Im Hintergrund sagt `state` mehr: `blocked` auch ohne Prozess (der Supervisor
  // stoppt Sessions, die lange niemand ansieht), `working` auch bei `idle`
  // (`/loop` wartet). `done` ohne Prozess ist frei. `stopped` und `failed` bleiben ohne Status.
  if (listed.state === 'blocked') return { ...known, status: 'needs-you', waitingFor }
  if (listed.state === 'working') return { ...known, status: 'running' }
  if (listed.status === undefined && listed.state === 'done') return { ...known, status: 'free' }
  if (listed.status !== 'idle') return known
  const idleSince = previous?.idleSince ?? now
  // Bis dahin bleibt der bisherige Status stehen. Gab es keinen, fehlt er.
  const status = now - idleSince >= FREE_AFTER_MS ? 'free' : previous?.status
  return { ...known, status, idleSince }
}

/** Was die Oberfläche davon sieht, zum Vergleichen. */
function visibleState(sessions: Map<string, TrackedActivity> | undefined): string {
  if (!sessions) return ''
  return JSON.stringify(
    [...sessions]
      .map(([id, { status, location, hostApp, name, waitingFor }]) => [id, status, location, hostApp, name, waitingFor])
      .sort(([a], [b]) => String(a).localeCompare(String(b)))
  )
}

/**
 * Fragt laufend ab, solange `wanted` das sagt, und meldet mit `changed` jede
 * Änderung an Status oder Ort. Die nächste Abfrage beginnt erst, wenn die
 * vorige fertig ist. Was `openInApp` nennt, hat den Ort *App*.
 */
export function watchActivity(
  sources: { cli: Pick<ClaudeCli, 'listAgents'>; data: Pick<ClaudeData, 'readHostApp'> },
  wanted: () => boolean,
  changed: () => void,
  openInApp: (sessionId: string) => boolean,
  isStopping: (sessionId: string) => boolean
): ActivityWatch {
  /** Die gelisteten Sessions. `undefined`, solange nichts bekannt ist. */
  let sessions: Map<string, TrackedActivity> | undefined
  /** Nach der ID der Session ihr frühester bekannter Start. */
  const firstStarts = new Map<string, number>()
  /** Fehlgeschlagene Abfragen am Stück. */
  let failures = 0
  /** Sessions, deren Ort veraltet ist, mit dem Zeitpunkt, seit dem er das ist. */
  const forgotten = new Map<string, number>()

  /** Die laufende Abfrage vor dem Anhängen oder Beenden. */
  let attachQuery: Promise<Map<string, TrackedActivity>> | undefined

  /** Klärt, was diese Abfrage neu weiß. `true`, wenn etwas davon veraltet war. */
  function settle(startedAt: number): boolean {
    const settled = [...forgotten].filter(([, since]) => since < startedAt)
    for (const [sessionId] of settled) forgotten.delete(sessionId)
    return settled.length > 0
  }

  const list = (includeStopped = false): Promise<ListedAgent[]> =>
    timeOperation('claude.agents', () => sources.cli.listAgents({ includeStopped }))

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

  async function query(startedAt: number): Promise<Map<string, TrackedActivity>> {
    const found = new Map(
      await Promise.all(
        (await list()).map(async (listed) => {
          const previous = sessions?.get(listed.sessionId)
          const tracked = track(listed, previous, startedAt)
          return [listed.sessionId, await withHostApp(listed, tracked, previous)] as const
        })
      )
    )
    for (const [sessionId, { runningSince }] of found) {
      if (runningSince === undefined) continue
      firstStarts.set(sessionId, Math.min(runningSince, firstStarts.get(sessionId) ?? Infinity))
    }
    return found
  }

  async function listedNow(sessionId: string): Promise<ListedNow | undefined> {
    let shared = attachQuery
    if (!shared) {
      shared = attachQuery = query(Date.now()).finally(() => {
        if (attachQuery === shared) attachQuery = undefined
      })
    }
    const listed = (await shared).get(sessionId)
    if (!listed) return undefined
    const { status, location, hostApp, name, attachId } = listed
    return { status, location, hostApp, name, attachId }
  }

  function detailsOf(sessionId: string): ListedDetails {
    const { cwd, runningSince, name } = sessions?.get(sessionId) ?? {}
    return { cwd, runningSince, name }
  }

  async function poll(): Promise<void> {
    const startedAt = Date.now()
    try {
      await pollOnce(startedAt)
    } catch (error) {
      // Ein Wurf außerhalb der Abfrage selbst, etwa beim Melden (A14).
      logError('Status der Sessions verarbeiten', error)
    } finally {
      // Der nächste Lauf ist immer geplant.
      const elapsed = Date.now() - startedAt
      // Nach langsamen Starts bekommt die CLI eine Pause. Sonst laufen auf Windows
      // bei Abfragen über dem Intervall ständig neue Prozesse direkt hintereinander.
      const rest = Math.min(POLL_INTERVAL_MS, Math.ceil(elapsed / 3))
      setTimeout(poll, Math.max(POLL_INTERVAL_MS - elapsed, rest))
    }
  }

  async function pollOnce(startedAt: number): Promise<void> {
    const before = visibleState(sessions)
    if (!wanted()) {
      // Nach einer Pause wäre der alte Stand falsch.
      sessions = undefined
      forgotten.clear()
    } else {
      const settled = await refresh(startedAt)
      // Auch bei gleichem Stand: Der vergessene Ort gilt wieder.
      if (settled || visibleState(sessions) !== before) changed()
    }
  }

  /** Fragt den Stand ab. `true`: Ein vergessener Ort gilt wieder. */
  async function refresh(startedAt: number): Promise<boolean> {
    try {
      sessions = await query(startedAt)
      failures = 0
      return settle(startedAt)
    } catch (error) {
      failures += 1
      // Nur der erste Fehler einer Reihe, sonst alle 2 Sekunden einer.
      if (failures === 1) logError('Status der Sessions abfragen', error)
      if (failures >= MAX_FAILURES) sessions = undefined
      // Bis dahin bleibt der alte Stand. Die Zeit für *frei* beginnt neu.
      for (const activity of sessions?.values() ?? []) delete activity.idleSince
      return false
    }
  }

  void poll()

  return {
    activityOf(sessionId) {
      const activity = sessions?.get(sessionId)
      const known: Activity =
        sessions && !activity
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
      if (openInApp(sessionId)) return { ...known, location: 'app', hostApp: undefined }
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
      const all = await list(true)
      const running = (await query(Date.now())).get(sessionId)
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
      const listed = await query(Date.now())
      // Auch das Anhängen danach darf keine ältere Abfrage mehr mitbenutzen.
      attachQuery = undefined
      return [...listed].find(([, activity]) => activity.attachId === attachId)?.[0]
    },
    detailsOf,
    firstStartOf: (sessionId) => firstStarts.get(sessionId),
    inBackground: () =>
      [...(sessions ?? [])]
        .filter(([, { location }]) => location === 'background')
        .map(([sessionId]) => [sessionId, detailsOf(sessionId)]),
    forgetLocation(sessionId) {
      // Auch das Anhängen danach darf keine ältere Abfrage mitbenutzen.
      attachQuery = undefined
      forgotten.set(sessionId, Date.now())
    }
  }
}
