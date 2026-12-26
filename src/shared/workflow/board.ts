/** Regeln des Boards: Spalte, Blockaden, Zähler und was mit einem Ticket geht. */
import { splitBlockerId, statusLineWord } from './markdown'
import { sessionRank, unknownRank, type Session, type SessionStatus } from '../session'
import type { Feature, Ticket, WorkflowConfig } from './model'
import type { SessionId } from '../brands'

export const isClosed = (ticket: Pick<Ticket, 'status'>): boolean => ticket.status === 'resolved'
export const isArchived = (ticket: Pick<Ticket, 'status'>): boolean => ticket.status === 'archived'

/** Erledigt für Abhängigkeiten: geschlossen, auch wenn es danach archiviert wurde. */
export const isDone = (ticket: Pick<Ticket, 'status' | 'archivedFrom'>): boolean =>
  isClosed(ticket) || (isArchived(ticket) && statusLineWord(ticket.archivedFrom) === 'resolved')

/** Wird ein offenes Ticket bei „Feature einstellen“ zu `wontfix`? */
export const isOpenWork = (ticket: Pick<Ticket, 'status'>): boolean =>
  !isClosed(ticket) && !isArchived(ticket) && ticket.status !== 'wontfix'

/** Ist das Ticket noch in der Triage, also ungeklärt oder ohne alle Angaben? */
export const inTriage = (ticket: Pick<Ticket, 'status'>): boolean =>
  ticket.status === 'needs-triage' || ticket.status === 'needs-info'

/** Die Spalte, die die Zuordnung für den Status nennt, sonst die Auffangspalte. */
export function statusColumn(status: string, config: WorkflowConfig): string {
  const mapped = (config.mapping as Record<string, string | undefined>)[status]
  return mapped && config.columns.some(({ id }) => id === mapped) ? mapped : config.fallback
}

/**
 * Die Spalte eines Tickets. `resolved` hat Vorrang, dann `needs-triage` und
 * `needs-info` (workflow-board/44): Setzt eine Session einen davon, steht die
 * Karte in der Spalte dieses Status, auch wenn `stage` eine andere nennt.
 * Sonst `stage`, wenn es die Spalte gibt, dann die Zuordnung des
 * Tracker-Status, sonst die Auffangspalte.
 */
export function columnOf(ticket: Pick<Ticket, 'status' | 'stage'>, config: WorkflowConfig): string {
  if (isClosed(ticket)) return config.mapping.resolved
  if (inTriage(ticket)) return statusColumn(ticket.status, config)
  const known = config.columns.some(({ id }) => id === ticket.stage)
  if (known && ticket.stage !== config.mapping.resolved) return ticket.stage
  return statusColumn(ticket.status, config)
}

/** Stammt `stage` aus dem Frontmatter, oder folgt die Spalte dem Tracker-Status? */
export function columnFromStage(ticket: Pick<Ticket, 'status' | 'stage'>, config: WorkflowConfig): boolean {
  return (
    !isClosed(ticket) &&
    !inTriage(ticket) &&
    !!ticket.stage &&
    ticket.stage !== config.mapping.resolved &&
    config.columns.some(({ id }) => id === ticket.stage)
  )
}

export interface Blocker {
  /** Wie in `blockedBy`: `04` im selben Feature, `sessions/28` in einem anderen. */
  id: string
  /** Feature-Ordner des blockierenden Tickets. */
  feature: string
  number: string
  /** Steht das blockierende Ticket in einem anderen Feature? */
  elsewhere: boolean
  /** Fehlt, wenn es kein Ticket mit der Nummer im Feature gibt. */
  ticket?: Ticket | undefined
}

/** So heißt eine Abhängigkeit auf der Karte: `#04` im selben Feature, `sessions #28` sonst. */
export const blockerLabel = (blocker: Pick<Blocker, 'feature' | 'number' | 'elsewhere'>): string =>
  blocker.elsewhere ? `${blocker.feature} #${blocker.number}` : `#${blocker.number}`

/**
 * Die offenen oder fehlenden Abhängigkeiten, im selben Feature und in anderen.
 * Eine Regel für Board, Details, „Session starten“, Schließen und Autopilot
 * (always-on-agents Q50, Q58): Erledigt ist nur, was es im Hauptordner ist.
 * Eine Fassung aus einem Worktree zählt nur, wenn ihr Pfad in `doneInMain`
 * (`WorkflowSnapshot.doneInMain`) steht, ihr Stand im ungemergten Worktree nicht.
 */
export function openBlockers(ticket: Ticket, tickets: readonly Ticket[], doneInMain: readonly string[]): Blocker[] {
  const done = (blocker: Ticket): boolean =>
    blocker.worktree === undefined ? isDone(blocker) : doneInMain.includes(blocker.path)
  return ticket.blockedBy
    .map((id) => {
      const { feature = ticket.feature, number } = splitBlockerId(id)
      return {
        id,
        feature,
        number,
        elsewhere: feature !== ticket.feature,
        ticket: tickets.find(
          (other) => other.feature === feature && other.number === number && other.path !== ticket.path
        )
      }
    })
    .filter(({ ticket: blocker }) => !blocker || !done(blocker))
}

interface TicketCounts {
  /** Alle nicht geschlossenen und nicht archivierten, auch die blockierten. */
  open: number
  blocked: number
  closed: number
  /** Zählen zu keinem der anderen. */
  archived: number
}

/** `all`: alle Tickets, für Blocker in anderen Features; `doneInMain` wie bei `openBlockers`. */
export function countTickets(
  tickets: readonly Ticket[],
  all: readonly Ticket[],
  doneInMain: readonly string[]
): TicketCounts {
  let closed = 0
  let blocked = 0
  let archived = 0
  for (const ticket of tickets) {
    if (isArchived(ticket)) archived++
    else if (isClosed(ticket)) closed++
    else if (openBlockers(ticket, all, doneInMain).length) blocked++
  }
  return { open: tickets.length - closed - archived, blocked, closed, archived }
}

const indexOf = (config: WorkflowConfig, id: string): number => config.columns.findIndex((column) => column.id === id)

/**
 * Die Stelle der letzten Spalte, in die ein Ticket in der Triage darf: die
 * Spalten von `needs-triage` und `needs-info` und die Auffangspalte, in der
 * neue Tickets landen. Alles rechts davon ist Arbeit an einem geklärten Ticket.
 */
export function triageLimit(config: WorkflowConfig): number {
  return Math.max(
    ...[config.mapping['needs-triage'], config.mapping['needs-info'], config.fallback].map((id) => indexOf(config, id))
  )
}

/**
 * Warum ein Ticket nicht in diese Spalte darf, sonst `undefined`:
 * - `closed`: Es ist geschlossen oder archiviert.
 * - `column`: Die Spalte gibt es nicht, oder es ist die geschlossene (dorthin nur über „Schließen“).
 * - `triage`: Es ist `needs-triage` oder `needs-info`. Dann steht es in der Spalte seines Status
 *   (`columnOf`, workflow-board/44); `stage` zählt nicht, also verschiebt es nur ein neuer Status.
 *   Erst triagieren, dann bauen (docs/agents/triage-labels.md).
 */
export type MoveRefusal = 'closed' | 'column' | 'triage'

export function moveRefusal(
  ticket: Pick<Ticket, 'status'>,
  target: string,
  config: WorkflowConfig
): MoveRefusal | undefined {
  if (isClosed(ticket) || isArchived(ticket)) return 'closed'
  if (target === config.mapping.resolved || indexOf(config, target) < 0) return 'column'
  if (inTriage(ticket) && target !== statusColumn(ticket.status, config)) return 'triage'
  return undefined
}

/** Ein Ticket darf in diese Spalte: siehe `moveRefusal`. */
export function canMove(ticket: Pick<Ticket, 'status'>, target: string, config: WorkflowConfig): boolean {
  return moveRefusal(ticket, target, config) === undefined
}

/**
 * Ist das die Spalte „Nachprüfen“? Gemeint sind die Spalten rechts der
 * Zielspalte beim Session-Start (`sessionTarget`) bis vor die geschlossene;
 * ohne Zielspalte die eine Spalte direkt vor der geschlossenen. Nie eine
 * Spalte, in die ein Status zur Triage oder zum Bauen führt, und nie die
 * Auffangspalte. In der Vorgabe ist das „Nachprüfen“.
 */
export function isReviewColumn(column: string, config: WorkflowConfig): boolean {
  const { mapping } = config
  if (
    [
      mapping.resolved,
      config.fallback,
      mapping['needs-triage'],
      mapping['needs-info'],
      mapping['ready-for-agent'],
      mapping.claimed
    ].includes(column)
  )
    return false
  const at = indexOf(config, column)
  if (at < 0) return false
  const target = config.sessionTarget ? indexOf(config, config.sessionTarget) : -1
  if (target >= 0) return at > target
  return at === indexOf(config, mapping.resolved) - 1
}

/** Gebaut ist, was in einer Prüfspalte steht oder geschlossen ist; Autopilot und Backlog zählen gleich. */
export const isBuiltColumn = (column: string, config: WorkflowConfig): boolean =>
  column === config.mapping.resolved || isReviewColumn(column, config)

/**
 * Die Spalte „Nachprüfen“, in die eine Bau-Session ein umgesetztes Ticket
 * stellt (workflow-board/40): die erste Spalte, für die `isReviewColumn` gilt.
 * `undefined`, wenn die Konfiguration keine hat.
 */
export function reviewColumn(config: WorkflowConfig): WorkflowConfig['columns'][number] | undefined {
  return config.columns.find(({ id }) => isReviewColumn(id, config))
}

/**
 * Was eine Session mit dem Ticket tut. Zuerst zählt der Status
 * (docs/agents/triage-labels.md): Ein Ticket in der Triage wird geklärt, nicht
 * umgesetzt; `ready-for-human` setzt ein Mensch um, die Session begleitet.
 * Sonst die Spalte: In „Nachprüfen“ prüft die Session nach, anderswo baut sie.
 * Ohne `config` zählt nur der Status.
 */
export type SessionPhase = 'triage' | 'clarify' | 'human' | 'build' | 'review'

export function sessionPhase(
  ticket: Pick<Ticket, 'status'> & { stage?: string | undefined },
  config?: WorkflowConfig
): SessionPhase {
  if (ticket.status === 'needs-triage') return 'triage'
  if (ticket.status === 'needs-info') return 'clarify'
  if (ticket.status === 'ready-for-human') return 'human'
  return config && isReviewColumn(columnOf({ status: ticket.status, stage: ticket.stage ?? '' }, config), config)
    ? 'review'
    : 'build'
}

/**
 * Wohin ein Ticket beim Session-Start wechseln darf: die Zielspalte (die der
 * Vorlage, `templateTarget`; ohne sie `sessionTarget` der Konfiguration), nur
 * beim Bauen und nur nach rechts. So bleibt ein Ticket in der Triage stehen,
 * und ein Start aus „Nachprüfen“ schiebt nie zurück. `''` heißt: Es bleibt.
 */
export function sessionMove(
  ticket: Pick<Ticket, 'status' | 'stage'>,
  config: WorkflowConfig,
  target = config.sessionTarget
): string | undefined {
  if (!target || sessionPhase(ticket, config) !== 'build' || !canMove(ticket, target, config)) return undefined
  return indexOf(config, target) > indexOf(config, columnOf(ticket, config)) ? target : undefined
}

/** Schließen geht, wenn alle Kriterien geprüft und alle Abhängigkeiten aufgelöst sind. */
export function closeRefusal(
  ticket: Ticket,
  tickets: readonly Ticket[],
  doneInMain: readonly string[]
): 'closed' | 'criteria' | 'blocked' | undefined {
  if (isClosed(ticket) || isArchived(ticket)) return 'closed'
  if (!ticket.criteria.length || ticket.criteria.some(({ checked }) => !checked)) return 'criteria'
  if (openBlockers(ticket, tickets, doneInMain).length) return 'blocked'
  return undefined
}

/** Warum sich an einem Ticket keine Session starten lässt, sonst `undefined`. */
type StartRefusal = 'closed' | 'archived' | 'wontfix' | 'blocked'

function startRefusal(
  ticket: Ticket,
  tickets: readonly Ticket[],
  doneInMain: readonly string[]
): StartRefusal | undefined {
  if (isClosed(ticket)) return 'closed'
  if (isArchived(ticket)) return 'archived'
  if (ticket.status === 'wontfix') return 'wontfix'
  if (openBlockers(ticket, tickets, doneInMain).length) return 'blocked'
  return undefined
}

/** Eine Session lässt sich starten, solange das Ticket offen und nicht blockiert ist. */
export function canStartSession(ticket: Ticket, tickets: readonly Ticket[], doneInMain: readonly string[]): boolean {
  return startRefusal(ticket, tickets, doneInMain) === undefined
}

/**
 * Wie es um die Sessions eines Tickets steht: der dringendste Status der
 * verknüpften Sessions in den Wörtern des Glossars (*braucht dich*, *frei*,
 * *läuft*, *beendet*), `none` ohne bekannte Session.
 */
export type TicketSessionState = SessionStatus | 'none'

/** Eine Session, wie das Board sie braucht. `replaces`: frühere IDs derselben Session. */
type LinkedSession = Pick<Session, 'id' | 'status'> & Partial<Pick<Session, 'replaces' | 'archived'>>

/** Sucht Sessions nach ihrer ID, auch nach einer früheren. */
export function sessionLookup<T extends LinkedSession>(sessions: readonly T[]): (id: string) => T | undefined {
  const byId = new Map<string, T>()
  for (const session of sessions) {
    for (const id of session.replaces ?? []) if (!byId.has(id)) byId.set(id, session)
  }
  for (const session of sessions) byId.set(session.id, session)
  return (id) => byId.get(id)
}

/** Ohne Status (`'none'`) gilt `unknownRank`: vor den beendeten, hinter allen anderen. */
const urgency = (state: TicketSessionState): number => (state === 'none' ? unknownRank : sessionRank[state])

/** Die verknüpften Sessions eines Tickets, die es noch gibt, die dringendste zuerst; jede nur einmal. */
export function linkedSessions<T extends LinkedSession>(
  ticket: Pick<Ticket, 'sessions'>,
  find: (id: string) => T | undefined
): T[] {
  const found = new Map<string, T>()
  for (const id of ticket.sessions) {
    const session = find(id)
    if (session) found.set(session.id, session)
  }
  return [...found.values()].sort((a, b) => urgency(a.status ?? 'none') - urgency(b.status ?? 'none'))
}

export function ticketSessionState(
  ticket: Pick<Ticket, 'sessions'>,
  find: (id: string) => LinkedSession | undefined
): TicketSessionState {
  return linkedSessions(ticket, find)[0]?.status ?? 'none'
}

/**
 * Die laufende Session eines Tickets für die Rückfrage vor einem neuen Start
 * (session-templates/11): eine verknüpfte, nicht archivierte Session, deren
 * Prozess noch lebt, also mit einem Ort in der App, im fremden Terminal oder
 * im Hintergrund und nicht *beendet*. Das umfasst *braucht dich*, *läuft*,
 * *frei* und eine eben gefundene ohne Status. Die dringendste zuerst.
 */
export function liveSession<T extends LinkedSession & Partial<Pick<Session, 'location'>>>(
  ticket: Pick<Ticket, 'sessions'>,
  find: (id: string) => T | undefined
): T | undefined {
  return linkedSessions(ticket, find).find(isLiveSession)
}

/**
 * Lebt der Prozess der Session noch, wie `liveSession` es meint? Auch für die
 * Rückfrage bei einer Session im gewählten Worktree (worktree-management/05).
 */
export function isLiveSession(
  session: Pick<Session, 'status'> & Partial<Pick<Session, 'archived' | 'location'>>
): boolean {
  return (
    !session.archived && session.status !== 'ended' && session.location !== undefined && session.location !== 'nowhere'
  )
}

/** Was braucht dich, was läuft: Tickets (nicht Sessions) je Zustand ihrer Sessions. */
export interface AttentionCounts {
  needsYou: number
  running: number
}

export function attentionCounts(
  tickets: readonly Ticket[],
  stateOf: (ticket: Ticket) => TicketSessionState
): AttentionCounts {
  let needsYou = 0
  let running = 0
  for (const ticket of tickets) {
    const state = stateOf(ticket)
    if (state === 'needs-you') needsYou++
    else if (state === 'running') running++
  }
  return { needsYou, running }
}

/** In einer Spalte: Karten, deren Session dich braucht, zuerst; sonst bleibt die Folge. */
export function needsYouFirst<T extends Ticket>(
  tickets: readonly T[],
  stateOf: (ticket: T) => TicketSessionState
): T[] {
  return tickets
    .map((ticket, index) => ({ ticket, index, first: stateOf(ticket) === 'needs-you' }))
    .sort((a, b) => Number(b.first) - Number(a.first) || a.index - b.index)
    .map(({ ticket }) => ticket)
}

/**
 * Was die Karte als Nächstes anbietet. `phase`: was ein neuer Start täte.
 * `session`: die dringendste verknüpfte Session zum Öffnen. `preferOpen`: Sie
 * braucht dich oder läuft; dann ist Öffnen die erste Wahl, ein neuer Start nur
 * die zweite. Ist sie frei oder beendet (etwa nach der Triage), bietet die
 * Karte beides an.
 */
export interface NextStart {
  phase: SessionPhase
  canStart: boolean
  reason?: StartRefusal | 'sunset' | undefined
  session?: LinkedSession | undefined
  preferOpen: boolean
}

export function nextStart(
  ticket: Ticket,
  tickets: readonly Ticket[],
  doneInMain: readonly string[],
  config: WorkflowConfig,
  find: (id: string) => LinkedSession | undefined,
  sunset = false
): NextStart {
  const refusal = sunset ? 'sunset' : startRefusal(ticket, tickets, doneInMain)
  const session = linkedSessions(ticket, find)[0]
  return {
    phase: sessionPhase(ticket, config),
    canStart: refusal === undefined,
    reason: refusal,
    session,
    preferOpen: session?.status === 'needs-you' || session?.status === 'running'
  }
}

/** Tickets, die „Wiederbeleben“ zurücksetzen kann: noch `wontfix` und mit `sunset_from`. */
export function restorableTickets(tickets: readonly Ticket[], feature: string): Ticket[] {
  return tickets.filter((ticket) => ticket.feature === feature && ticket.status === 'wontfix' && !!ticket.sunsetFrom)
}

/** Für die Suche: Nummer, Titel, Beschreibung, Status, Typ und Referenzen. */
export function matchesQuery(ticket: Ticket, query: string, typeName: string): boolean {
  const wanted = query.trim().toLocaleLowerCase()
  if (!wanted) return true
  return [`#${ticket.number}`, ticket.title, ticket.description, ticket.status, typeName, ...ticket.references]
    .join(' ')
    .toLocaleLowerCase()
    .includes(wanted)
}

/** Ob ein Feature zur Suche passt: Name, Ordner, Pfad oder Beschreibung. */
export function matchesFeature(feature: Feature, query: string): boolean {
  const wanted = query.trim().toLocaleLowerCase()
  if (!wanted) return true
  return [feature.title, feature.id, feature.path, feature.description].join(' ').toLocaleLowerCase().includes(wanted)
}

/** Das Ticket, mit dem eine Session verknüpft ist. */
export function ticketOfSession(tickets: readonly Ticket[], sessionId: SessionId): Ticket | undefined {
  return tickets.find(({ sessions }) => sessions.includes(sessionId))
}

/** Die nächste freie Nummer in einem Feature. */
export function nextNumber(numbers: readonly string[]): string {
  const highest = numbers.reduce((max, number) => Math.max(max, Number(number) || 0), 0)
  return String(highest + 1).padStart(2, '0')
}
