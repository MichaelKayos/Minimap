/**
 * Der reine Teil der Aktivitätserkennung: was ein Eintrag aus
 * `claude agents --json` über Status, Ort und Angaben einer Session sagt.
 * Das Abfragen steht in `src/main/sessions/activity.ts`.
 */
import * as v from 'valibot'
import type { AbsolutePath, SessionId } from '../brands'
import type { AttachId, ListedAgent } from '../claude/claude-cli'
import type { HostApp, SessionLocation, SessionStatus } from '../session'

/** Der Arbeitsordner, wie die CLI ihn nennt: ein voller Pfad, markiert beim Lesen (architecture/103). */
const cwdSchema = v.pipe(v.string(), v.brand('AbsolutePath'))

/** So lange muss `idle` am Stück gemeldet werden, bis *frei* gilt. */
const FREE_AFTER_MS = 5_000

export interface Activity {
  // Was sich nicht feststellen lässt, fehlt.
  status?: SessionStatus | undefined
  location?: SessionLocation | undefined
  hostApp?: HostApp | undefined
  /** Worauf eine Session wartet, die dich braucht, wie die CLI es sagt (`permission prompt`). */
  waitingFor?: string | undefined
}

/** Was die Liste außer Status und Ort über eine Session sagt. */
export interface ListedDetails {
  cwd?: AbsolutePath | undefined
  /** Seit wann sie läuft, in Millisekunden seit 1970. */
  runningSince?: number | undefined
  /** Nur ein vergebener, nicht die kurze ID als Ersatz. */
  name?: string | undefined
}

/** Was eine neue Abfrage über eine laufende Session sagt. */
export interface ListedNow {
  cwd?: AbsolutePath | undefined
  status?: SessionStatus | undefined
  location?: SessionLocation | undefined
  hostApp?: HostApp | undefined
  /** Nur ein vergebener, wie in `ListedDetails`. */
  name?: string | undefined
  /** Die ID für `claude attach` und `claude stop`, nur im Hintergrund. */
  attachId?: AttachId | undefined
}

export interface TrackedActivity extends Activity, ListedDetails {
  attachId?: AttachId | undefined
  /** Der Prozess, für den `hostApp` gilt. Fehlt, solange es nicht zu lesen war. */
  hostAppOfPid?: number
  /** Seit wann ohne Unterbrechung `idle` gemeldet wird. */
  idleSince?: number | undefined
}

function locationOf(kind: unknown): SessionLocation | undefined {
  if (kind === 'interactive') return 'terminal'
  if (kind === 'background') return 'background'
  return undefined
}

export function track(listed: ListedAgent, previous: TrackedActivity | undefined, now: number): TrackedActivity {
  const { attachId } = listed
  const named = typeof listed.name === 'string' && listed.name !== attachId
  const cwd = v.safeParse(cwdSchema, listed.cwd)
  const known = {
    location: locationOf(listed.kind),
    attachId,
    cwd: cwd.success ? cwd.output : undefined,
    runningSince: typeof listed.startedAt === 'number' ? listed.startedAt : undefined,
    name: named ? (listed.name as string) : undefined
  }
  const waitingFor =
    typeof listed.waitingFor === 'string' && listed.waitingFor.trim() ? listed.waitingFor.trim() : undefined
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
export function visibleState(sessions: Map<SessionId, TrackedActivity> | undefined): string {
  if (!sessions) return ''
  return JSON.stringify(
    [...sessions]
      .map(([id, { status, location, hostApp, name, waitingFor }]) => [id, status, location, hostApp, name, waitingFor])
      .sort(([a], [b]) => String(a).localeCompare(String(b)))
  )
}
