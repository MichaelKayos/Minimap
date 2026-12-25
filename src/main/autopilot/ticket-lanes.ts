/**
 * Der Ticket-Autopilot aus Sicht der Fastlane, je Ordner (workflows/89): woran er arbeitet und was er als Nächstes starten
 * könnte (`read`), und umgekehrt, was sie ihm erlaubt (`turnOf`, `rests`). Ohne Fastlane (`minimap autopilot`, oder der
 * Laufmonitor der Umgebung ist noch nicht da) darf er alles. Der Verlauf sagt, was angehalten ist; im Speicher steht nur,
 * seit wann ein Ticket wartet.
 */
import { clockOf } from '../../shared/autopilot/run-clock'
import { isHalted } from '../../shared/autopilot/run-halt'
import type { AutopilotRun } from '../../shared/autopilot/runs'
import type { AbsolutePath } from '../../shared/brands'
import { featureFolderOf } from '../../shared/workflow/paths'
import type { HaltSessions } from '../ports/halt-sessions'
import type { LaneForTickets, LaneTicket, ReadyTicket, TicketLane, TicketRun, TicketWork } from '../ports/ticket-lane'
import type { AutopilotDependencies } from './watcher-dependencies'

/** So lange nach seinem Ende zählt ein Lauf noch: länger als jede Lücke, die eine Fastlane überbrückt. */
const RECENT = 60 * 60_000

interface Joined {
  lane: LaneForTickets
  sessions: HaltSessions
  /** Ob Minimap die CLI schon geprüft hat; vorher beendet und weckt es nichts. */
  usable(): boolean
}

interface Folder {
  joined?: Joined | undefined
  /** Was zuletzt starten konnte oder gerade startet. */
  entries: Map<string, ReadyTicket>
  ready: readonly string[]
  told: string
}

interface Parts extends Pick<AutopilotDependencies, 'runs' | 'now'> {
  keyOf(root: string): string
  startsOf(root: AbsolutePath): { readonly starting: ReadonlySet<string> }
  touch(root: string): void
}

export const laneTicketOf = ({ ticket, pullRequest }: Pick<AutopilotRun, 'ticket' | 'pullRequest'>): LaneTicket => ({
  ticket,
  branch: pullRequest?.branch
})

function standingOf(run: AutopilotRun): TicketRun['standing'] {
  if (isHalted(run)) return 'halted'
  if (run.end !== undefined) return run.result === 'in-review' ? 'completed' : 'left'
  return run.halt || (run.result === 'running' && clockOf(run).working) ? 'working' : 'human'
}

export function ticketLanes({ runs, now, keyOf, startsOf, touch }: Parts) {
  const folders = new Map<string, Folder>()
  /** Angehaltene Starts, bis ihr Ergebnis kommt: Sie sind kein Fehlstart. */
  const refused = new Set<string>()
  const refusal = (root: string, ticket: string) => JSON.stringify([keyOf(root), ticket])
  function folderOf(root: string): Folder {
    const folder = folders.get(keyOf(root)) ?? { entries: new Map(), ready: [], told: '' }
    folders.set(keyOf(root), folder)
    return folder
  }

  function read(root: AbsolutePath): TicketWork {
    const { entries, ready } = folderOf(root)
    const all = runs.runs(root)
    /** Der erste Lauf am Feature: Eine Fastlane verliert ihr Alter nicht, wenn ihre Läufe enden. */
    const sinceOf = (ticket: string, own: number) =>
      Math.min(
        own,
        ...all.filter((run) => featureFolderOf(run.ticket) === featureFolderOf(ticket)).map(({ start }) => start)
      )
    const seen = all.filter(({ end }) => end === undefined || now() - end < RECENT)
    const starting = [...startsOf(root).starting].map((ticket) => entries.get(ticket) ?? { ticket, since: now() })
    return {
      runs: [
        ...seen.map((run) => ({
          ...laneTicketOf(run),
          since: sinceOf(run.ticket, run.start),
          standing: standingOf(run),
          at: run.end ?? clockOf(run).at
        })),
        ...starting.map((one) => ({ ...one, standing: 'working' as const, at: one.since }))
      ],
      ready: ready.flatMap((ticket) => {
        const entry = entries.get(ticket)
        return entry ? [{ ...entry, since: sinceOf(ticket, entry.since) }] : []
      })
    }
  }

  /** Meldet der Fastlane, wenn sich ihr Bild vom Ordner geändert hat. */
  function tell(root: AbsolutePath): void {
    const folder = folderOf(root)
    if (!folder.joined) return
    const told = JSON.stringify(read(root))
    if (told === folder.told) return
    folder.told = told
    folder.joined.lane.changed()
  }

  const turnOf = (root: AbsolutePath, ticket: LaneTicket) => folderOf(root).joined?.lane.turnOf(ticket) ?? 'free'

  return {
    of: (root: AbsolutePath) => folderOf(root).joined,
    turnOf,
    tell,
    /** Was nach einer Lesung starten könnte. Ein Ticket behält, seit wann es wartet, bis sein Start vorbei ist. */
    ready(root: AbsolutePath, tickets: readonly LaneTicket[]): void {
      const folder = folderOf(root)
      const { starting } = startsOf(root)
      const kept = [...folder.entries.values()].filter(({ ticket }) => starting.has(ticket))
      const found = tickets.map((one) => ({ ...one, since: folder.entries.get(one.ticket)?.since ?? now() }))
      folder.entries = new Map([...kept, ...found].map((one) => [one.ticket, one]))
      folder.ready = tickets.map(({ ticket }) => ticket).filter((ticket) => !starting.has(ticket))
      tell(root)
    },
    /** Ob eine andere Fastlane den vorbereiteten Start noch anhält; `wasRefused` nennt es danach einmal. */
    refuses(root: AbsolutePath, ticket: LaneTicket): boolean {
      if (turnOf(root, ticket) !== 'later') return false
      refused.add(refusal(root, ticket.ticket))
      return true
    },
    wasRefused: (root: AbsolutePath, ticket: string) => refused.delete(refusal(root, ticket)),
    /** Der Platz des Ordners an der Fastlane des Rechners. */
    connect: (root: AbsolutePath, sessions: HaltSessions, usable: () => boolean): TicketLane => ({
      join(lane) {
        folderOf(root).joined = { lane, sessions, usable }
        touch(root)
      },
      read: () => read(root),
      touch: () => touch(root)
    })
  }
}
