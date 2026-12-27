/**
 * Wann eine Fastlane die übrige Arbeit hält (workflows/88), rein aus dem Laufjournal, dem Stapel und dem gelesenen Stand:
 *
 * - Solange einer ihrer Läufe arbeitet, hält sie. Braucht einer einen Menschen und arbeitet keiner, hält sie nicht.
 * - Zwischen zwei Läufen, etwa nach „Umsetzen“ und vor „Review“, hält sie weiter, bis ein Lesen, das nach dem Ende des
 *   letzten Laufs begann, nichts Neues brachte. Diese Lücke verlängert einen Halt nur, sie beginnt keinen.
 * - Kann der Ticket-Autopilot an ihr gleich ein Ticket starten (workflows/89), hält sie auch dann weiter, wenn ein anderes
 *   auf einen Menschen wartet oder ohne Ergebnis endete.
 * - Jede Lücke hat eine Grenze. Darum bleibt auch ohne GitHub nichts für immer angehalten: Der Lauf endet oder braucht mit
 *   seiner Frist einen Menschen.
 */
import type { LaneStanding } from '../../ports/ticket-lane'
import { QUIET } from '../triggers/facts-wait'

/** So lange hält eine Lücke höchstens, wenn GitHub nicht lesbar ist oder das Wartende nicht starten kann. */
const UNREAD = 30 * 60_000
/** So lange zählt eine laufende CI ohne einen Lauf höchstens als Arbeit; danach hängt sie eher. */
const CHECKS = 2 * 60 * 60_000

export interface LaneRun {
  readonly standing: LaneStanding
  /** Beginn und letzter Prüfpunkt, in Millisekunden seit 1970. */
  readonly since: number
  readonly at: number
}

/** Das letzte Lesen auf GitHub, solange es gelungen ist. */
export interface LaneReading {
  readonly at: number
  readonly until: number
  /** Die CI läuft auf dem aktuellen Commit. */
  readonly checking: boolean
}

export interface Lane {
  readonly key: string
  /** Ob sie Vorrang hat und noch nicht abgenommen ist; ohne Wert ist es nicht lesbar. */
  readonly marked: boolean | undefined
  readonly runs: readonly LaneRun[]
  /** Seit wann etwas an ihr auf seinen Start wartet. */
  readonly waiting: readonly number[]
  /** Seit wann Tickets an ihr starten könnten. */
  readonly ready: readonly number[]
  /** Nur an einem Pull Request; ein Feature liegt im Projekt. */
  readonly github?: { readonly reading: LaneReading | undefined } | undefined
}

/** Ob nach dem Ende des letzten Laufs noch etwas zu erwarten ist. */
function between({ waiting, github }: Lane, end: number, now: number): boolean {
  const gone = now - end
  if (gone < QUIET) return true
  if (waiting.length && gone < UNREAD) return true
  if (!github) return false
  const { reading } = github
  if (!reading || now > reading.until) return gone < UNREAD
  return reading.at < end + QUIET || (reading.checking && gone < CHECKS)
}

/** Ob die Fastlane jetzt hält; `held`: Sie hielt bis eben. `given`: seit wann sie dran ist. */
export function holding(lane: Lane, held: boolean, now: number, given = 0): boolean {
  const has = (standing: LaneStanding) => lane.runs.some((run) => run.standing === standing)
  // Ohne lesbare Marke gilt nur, was schon hielt, und nie etwas, das selbst angehalten ist.
  if (!(lane.marked ?? (held && !has('halted')))) return false
  if (has('working')) return true
  if (!held) return false
  const [last] = lane.runs.toSorted((a, b) => b.at - a.at)
  if (lane.ready.length && now - Math.max(last?.at ?? 0, given) < UNREAD) return true
  if (has('human')) return false
  return last?.standing === 'completed' && between(lane, last.at, now)
}

const entered = ({ runs, waiting, ready }: Lane) => Math.min(...runs.map(({ since }) => since), ...waiting, ...ready)

/** Der ältere Eintrag zuerst. */
export const byEntry = (a: Lane, b: Lane): number => entered(a) - entered(b) || (a.key < b.key ? -1 : 1)
