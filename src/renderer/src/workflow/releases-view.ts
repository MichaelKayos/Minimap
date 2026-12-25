/**
 * Was die Ansicht „Releases“ zeigt (releases/04), ohne Vue: welche Dateien offen, abgeschlossen oder ungültig sind,
 * die Einträge eines Releases mit Titel, Stand und Tickets, und die Wörter dazu. Auflösen und Zählen macht
 * `shared/releases/scope.ts`; hier entsteht keine zweite Zählung.
 */
import type { EntryPath } from '../../../shared/brands'
import type { ReleaseFile } from '../../../shared/releases/change'
import {
  isOpenRelease,
  type Release,
  type ReleaseInvalidReason,
  type ReleaseProblem,
  type ScopeEntry
} from '../../../shared/releases/model'
import {
  countedTickets,
  countProgress,
  releaseEntries,
  scopeKey,
  ticketsOf,
  type ShippedProgress,
  type TicketProgress
} from '../../../shared/releases/scope'
import { isReleaseVersion, releaseFileName } from '../../../shared/releases/version'
import { compareVersions } from '../../../shared/util/semver'
import {
  attentionCounts,
  isArchived,
  isDone,
  isOpenWork,
  openBlockers,
  type AttentionCounts,
  type TicketSessionState
} from '../../../shared/workflow/board'
import type { Feature, Ticket, WorkflowEpic } from '../../../shared/workflow/model'
import { m } from '../composables/use-i18n'
import { formatDay } from '../costs/format'
import { sessionStatusWord } from '../sessions/status'
import { statusLabel } from './ticket-words'

/** Die Reiter auf der Seite eines Releases. */
export type ReleaseTab = 'scope' | 'criteria' | 'notes' | 'followUps'

/** Das Symbol je Art eines Eintrags im Umfang. */
export const kindIcons = { epic: 'layers', feature: 'board', ticket: 'ticket' } as const

/** Eine lesbare Datei; `problems` nennt, was an ihr nicht taugt. */
export interface ShownRelease {
  readonly fileName: string
  readonly path: EntryPath
  readonly release: Release
  readonly problems: readonly ReleaseProblem[]
}

/** Eine ungültige Datei: Sie lässt sich nur öffnen. */
export interface InvalidRelease {
  readonly fileName: string
  readonly path: EntryPath
  readonly reason: ReleaseInvalidReason
}

interface ReleaseLists {
  /** Geplant und in Arbeit, die kleinste Version zuerst. */
  readonly open: readonly ShownRelease[]
  /** Veröffentlicht und abgesagt, die größte Version zuerst. */
  readonly closed: readonly ShownRelease[]
  readonly invalid: readonly InvalidRelease[]
}

/** Teilt die Dateien auf die Listen auf. */
export function releaseLists(files: readonly ReleaseFile[]): ReleaseLists {
  const shown: ShownRelease[] = []
  const invalid: InvalidRelease[] = []
  for (const { fileName, path, read } of files) {
    if (read.state === 'invalid') invalid.push({ fileName, path, reason: read.reason })
    else shown.push({ fileName, path, release: read.release, problems: read.state === 'valid' ? [] : read.problems })
  }
  shown.sort((a, b) => compareVersions(a.release.version, b.release.version))
  return {
    open: shown.filter(({ release }) => isOpenRelease(release)),
    closed: shown.filter(({ release }) => !isOpenRelease(release)).reverse(),
    invalid
  }
}

/** „0.2.0.md: Datei nicht lesbar“: die Dateien, an denen das Speichern der Züge hängt, je mit ihrem Zustand. */
export function heldText(files: readonly ReleaseFile[]): string {
  const { problems, common } = m().workflow.releases
  return files
    .map(({ fileName, read }) =>
      read.state === 'invalid'
        ? `${fileName}: ${problems.file[read.reason]}`
        : `${fileName}: ${common.status[read.release.status]}`
    )
    .join(' · ')
}

/** Der Teil des Boards, aus dem Titel und Tickets kommen. */
export interface ReleaseSource {
  readonly features: readonly Feature[]
  readonly tickets: readonly Ticket[]
  readonly epics: readonly WorkflowEpic[]
  /** `WorkflowSnapshot.doneInMain`, für offene Abhängigkeiten. */
  readonly doneInMain: readonly string[]
  sessionState(ticket: Ticket): TicketSessionState
}

/** Der Zustand eines Tickets als Wort; `session` nur bei „braucht dich“ und „läuft“, die eine Statusfarbe tragen. */
export interface TicketWord {
  readonly word: string
  readonly session?: 'needs-you' | 'running'
  readonly icon?: 'check' | 'lock'
}

/** Erledigt und archiviert gehen vor, dann die Session, offene Abhängigkeiten und der Status, wie auf dem Board. */
export function ticketWord(ticket: Ticket, source: ReleaseSource): TicketWord {
  const { board, counts } = m().workflow
  if (isDone(ticket)) return { word: statusLabel('resolved'), icon: 'check' }
  if (isArchived(ticket)) return { word: counts.archived }
  if (isOpenWork(ticket)) {
    const session = source.sessionState(ticket)
    if (session === 'needs-you' || session === 'running') return { word: sessionStatusWord(session), session }
    if (openBlockers(ticket, source.tickets, source.doneInMain).length) return { word: counts.blocked, icon: 'lock' }
  }
  return { word: ticket.status ? statusLabel(ticket.status) : board.noStatus }
}

/** Wie viele offene Tickets dich brauchen, laufen und blockiert sind (UC4); ein blockiertes mit Session zählt in beidem. */
export interface ScopeStates extends AttentionCounts {
  readonly blocked: number
}

/** Zählt die Zustände der Tickets, die im Fortschritt zählen, blockierte nach derselben Regel wie `blockedTickets`. */
export function countStates(tickets: readonly Ticket[], source: ReleaseSource): ScopeStates {
  const open = countedTickets(tickets, source).filter(isOpenWork)
  return {
    ...attentionCounts(open, (ticket) => source.sessionState(ticket)),
    blocked: open.filter((ticket) => openBlockers(ticket, source.tickets, source.doneInMain).length > 0).length
  }
}

/** Dasselbe über alle Einträge, die für das Release gelten, jedes Ticket einmal. */
export const releaseStates = (release: Release, source: ReleaseSource): ScopeStates =>
  countStates(ticketsOf(releaseEntries(release, source)), source)

/** Ein Ticket im Umfang. */
interface ScopeTicket {
  readonly path: EntryPath
  /** „alpha #04“. */
  readonly reference: string
  readonly title: string
  /** Fehlt an einem veröffentlichten Release: Was mit dem Ticket danach geschieht, ändert nichts an ihm (D30). */
  readonly state?: TicketWord
}

/** Ein Feature eines Epics im Umfang. */
interface ScopeMember {
  readonly id: string
  readonly title: string
  readonly progress: TicketProgress
  readonly states: ScopeStates
}

/** Ein Eintrag im Umfang mit seinem Ziel. Ohne `found` ist `title` die Kennung aus der Datei. */
export interface ScopeCard extends ScopeEntry {
  readonly key: string
  readonly title: string
  readonly found: boolean
  readonly progress: TicketProgress
  readonly states: ScopeStates
  readonly tickets: readonly ScopeTicket[]
  /** Die Features eines Epics. */
  readonly members: readonly ScopeMember[]
}

/** „alpha #04“; aus dem Feature „Ohne Feature“ „ohne Feature #04“ (D26). */
export function ticketReference(
  { feature, number }: Pick<Ticket, 'feature' | 'number'>,
  { features }: Pick<ReleaseSource, 'features'>
): string {
  const loose = features.some(({ id, withoutFeature }) => withoutFeature && id === feature)
  return `${loose ? m().workflow.releases.common.withoutFeature : feature} #${number}`
}

const scopeTicket = (ticket: Ticket, source: ReleaseSource): ScopeTicket => ({
  path: ticket.path,
  reference: ticketReference(ticket, source),
  title: ticket.title
})

/** Der Titel des Ziels, sonst die Kennung (ein Epic, das nur Features nennen, hat keinen). */
function titleOf({ kind, id }: ScopeEntry, tickets: readonly Ticket[], source: ReleaseSource): string {
  if (kind === 'ticket') return tickets[0]?.title ?? id
  return (kind === 'epic' ? source.epics : source.features).find((one) => one.id === id)?.title ?? id
}

/** Die Einträge, die für das Release gelten (`releaseEntries`), in der Reihenfolge der Datei. */
export function scopeCards(release: Release, source: ReleaseSource): ScopeCard[] {
  const seen = new Map<string, number>()
  return releaseEntries(release, source).map((entry) => {
    const { kind, id, found } = entry
    // Von Hand kann derselbe Eintrag zweimal dastehen.
    const again = seen.get(scopeKey(entry)) ?? 0
    seen.set(scopeKey(entry), again + 1)
    const members = entry.kind === 'epic' ? source.features.filter((feature) => feature.epic === entry.id) : []
    return {
      key: again ? `${scopeKey(entry)}:${again}` : scopeKey(entry),
      kind,
      id,
      title: titleOf(entry, entry.tickets, source),
      found,
      progress: countProgress(entry.tickets, source),
      states: countStates(entry.tickets, source),
      tickets: entry.tickets.map((ticket) => ({
        ...scopeTicket(ticket, source),
        ...(release.status === 'released' ? {} : { state: ticketWord(ticket, source) })
      })),
      members: members.map(({ id, title }) => {
        const own = entry.tickets.filter((ticket) => ticket.feature === id)
        return { id, title, progress: countProgress(own, source), states: countStates(own, source) }
      })
    }
  })
}

/** „12 von 30 Tickets erledigt · 2 verworfen“, veröffentlicht „4 Tickets ausgeliefert“; ohne zählbare Tickets `empty`. */
export function progressText(progress: TicketProgress | ShippedProgress, empty: string): string {
  const words = m().workflow.releases
  if ('shipped' in progress) return progress.shipped ? words.progress.shipped(progress.shipped) : empty
  const { done, total, discarded } = progress
  const parts = [
    total ? words.progress.done(done, total) : discarded ? '' : empty,
    discarded ? words.progress.discarded(discarded) : ''
  ]
  return parts.filter(Boolean).join(' · ')
}

/** Was da steht, wenn ein Release keine Tickets zählt: ohne Einträge „Kein Umfang“, veröffentlicht „Keine Tickets“. */
export const emptyWord = ({ status, scope }: Pick<Release, 'status' | 'scope'>): string =>
  scope.length || status === 'released' ? m().workflow.features.noTickets : m().workflow.releases.common.noScope

/** Ein Tag eines Releases ausgeschrieben, sonst „ohne Datum“. */
export const dayText = (day: string | undefined): string =>
  day ? formatDay(day, 'long') : m().workflow.releases.common.noDate

/** Die Felder, die an einer lesbaren Datei nicht taugen: „Ungültig: Zieldatum, Umfang (Eintrag 2)“. */
export function problemText(problems: readonly ReleaseProblem[]): string {
  const { fields, problems: words } = m().workflow.releases
  const names = problems.map((one) => {
    const field = fields[one.field]
    if (one.problem === 'invalid-entry') return words.entry(field, one.entry + 1)
    return one.problem === 'missing' ? words.missing(field) : field
  })
  return names.length ? words.invalidFields([...new Set(names)].join(', ')) : ''
}

/** Warum eine neue Version nicht geht, schon vor der Vorschau; `undefined`, wenn sie passt. Leer ist noch kein Fehler. */
export function versionProblem(
  version: string,
  files: readonly Pick<ReleaseFile, 'fileName'>[]
): 'invalid-version' | 'exists' | undefined {
  if (!version) return undefined
  if (!isReleaseVersion(version)) return 'invalid-version'
  // Windows und macOS unterscheiden Groß- und Kleinschreibung im Dateinamen nicht.
  const name = releaseFileName(version).toLowerCase()
  return files.some((file) => file.fileName.toLowerCase() === name) ? 'exists' : undefined
}
