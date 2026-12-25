/**
 * Was eine Änderung an einem Ticket bewirkt, als reine Funktion (architecture/42).
 * Der Hauptprozess (`main/workflow/write-ticket.ts`) fragt mit `factsNeeded`, welche
 * Fakten über die Umgebung eine Änderung braucht, holt sie, ruft
 * `applyTicketChange` und schreibt das Ergebnis. Fixtures je Art der Änderung
 * liegen unter `fixtures/workflow-changes/` im Wurzelordner.
 */
import { reviewWrite, type ReviewChange } from './review-write'
import type { Language } from '../i18n'
import { canMove, closeRefusal, isArchived, isClosed, isOpenWork, moveRefusal } from './board'
import { TICKET_ASSETS } from './images'
import {
  addCriterion,
  archiveTicket,
  changeStatus,
  removeCriterion,
  removeField,
  reopenTicket,
  resolveTicket,
  restoreTicket,
  reviveTicket,
  setCriterion,
  setCriterionPlan,
  setField,
  sunsetTicket
} from './markdown'
import { ticketMarkdown, type NewCriterion } from './new-markdown'
import type { Ticket, BoardTicketChange, TicketImage, TicketWriteResult, WorkflowConfig } from './model'
import { pathProblem, relativePath } from './paths'
import { bugCriteria, fileHeadings, reviveNotes, screenshotAlts } from './prompt'

/** So viele Dateireferenzen trägt ein Ticket höchstens. */
const MAX_REFERENCES = 200

/**
 * Dazu, was die Oberfläche schicken darf: `wontfix` beim Einstellen eines
 * Features und `revive` beim Wiederbeleben mit Zurücksetzen der Tickets
 * (`date`: der Tag für den Vermerk).
 */
export type Change =
  | BoardTicketChange
  | ReviewChange
  | { kind: 'wontfix'; note: string }
  | { kind: 'revive'; date: string }

type RefusalReason = Extract<TicketWriteResult, { kind: 'refused' }>['reason']

type Applied = { text: string } | { refused: RefusalReason }

/**
 * Was eine Änderung über die Umgebung wissen muss. `reference`: der geprüfte
 * Pfad einer neuen Referenz, `null`, wenn er nach draußen zeigt.
 * `boardTickets`: alle Tickets des Boards, `boardDoneInMain` dazu
 * `WorkflowSnapshot.doneInMain` für die Blocker (Q58). `featureSunset`: Ist
 * das Feature des Tickets eingestellt?
 */
export interface ChangeFacts {
  reference?: string | null | undefined
  boardTickets?: readonly Ticket[] | undefined
  boardDoneInMain?: readonly string[] | undefined
  featureSunset?: boolean | undefined
}

/**
 * Welche Fakten `change` braucht: `reference`, der zu prüfende Pfad; `board`,
 * alle Tickets; `sunset`, ob das Feature eingestellt ist. Hängt nur an der Art
 * der Änderung und ihrem Pfad.
 */
export function factsNeeded(change: Change): { reference?: string; board?: true; sunset?: true } {
  switch (change.kind) {
    case 'addReference':
      return pathProblem(change.path) ? {} : { reference: change.path }
    case 'review':
      return { board: true, sunset: true }
    case 'resolve':
      return { board: true }
    case 'status':
      return { sunset: true }
    case 'addCriterion':
    case 'archive':
    case 'criterion':
    case 'criterionPlan':
    case 'linkSession':
    case 'unlinkSession':
    case 'removeCriterion':
    case 'removeReference':
    case 'reopen':
    case 'restore':
    case 'revive':
    case 'stage':
    case 'wontfix':
    default:
      return {}
  }
}

/**
 * Wo das gemeinte Kriterium jetzt steht: an seiner Stelle, wenn der Name noch
 * passt, sonst das erste mit diesem Namen. `undefined`, wenn es fehlt.
 */
function criterionIndex(ticket: Ticket, change: { index: number; label: string }): number | undefined {
  const label = change.label.trim()
  if (ticket.criteria[change.index]?.label === label) return change.index
  const found = ticket.criteria.findIndex((criterion) => criterion.label === label)
  return found < 0 ? undefined : found
}

/** Was eine Änderung über das Ticket und seine Umgebung weiß. */
interface ChangeContext {
  ticket: Ticket
  text: string
  facts: ChangeFacts
  config: WorkflowConfig
  language: Language
}

type ChangeOf<K extends Change['kind']> = Extract<Change, { kind: K }>
type ChangeHandlers = { [K in Change['kind']]: (context: ChangeContext, change: ChangeOf<K>) => Applied }

/** Der Status, den ein Vermerk festhält: das Statuswort, wie es in der Datei steht. */
const statusOf = (ticket: Ticket): string => ticket.statusText || ticket.status

/** Ein Kriterium ändern oder entfernen, wenn es noch da ist (siehe `criterionIndex`). */
function withCriterion(
  ticket: Ticket,
  change: { index: number; label: string },
  apply: (index: number) => string
): Applied {
  const index = criterionIndex(ticket, change)
  return index === undefined ? { refused: 'gone' } : { text: apply(index) }
}

function addReference({ ticket, text, facts }: ChangeContext, path: string): Applied {
  const problem = pathProblem(path)
  if (problem) return { refused: problem }
  const checked = facts.reference
  if (checked === undefined || checked === null) return { refused: 'outside' }
  if (ticket.references.includes(checked)) return { text }
  if (ticket.references.length >= MAX_REFERENCES) return { refused: 'limit' }
  return { text: setField(text, 'references', [...ticket.references, checked]) }
}

function removeReference({ ticket, text }: ChangeContext, raw: string): Applied {
  const path = relativePath(raw) ?? raw
  if (!ticket.references.includes(path)) return { text }
  return {
    text: setField(
      text,
      'references',
      ticket.references.filter((one) => one !== path)
    )
  }
}

function resolveIfAllowed({ ticket, text, facts }: ChangeContext): Applied {
  const tickets = facts.boardTickets ?? []
  const refusal = closeRefusal(
    ticket,
    tickets.map((one) => (one.path === ticket.path ? ticket : one)),
    facts.boardDoneInMain ?? []
  )
  if (refusal) return { refused: refusal }
  return { text: resolveTicket(text, statusOf(ticket)) }
}

function setManualStatus({ ticket, text, facts }: ChangeContext, status: ChangeOf<'status'>['status']): Applied {
  // Geschlossene und archivierte Tickets gehen über ihre eigenen Aktionen.
  if (isClosed(ticket) || isArchived(ticket)) return { refused: 'closed' }
  if (facts.featureSunset) return { refused: 'sunset' }
  if (ticket.status === status) return { text }
  return { text: changeStatus(text, ticket.statusText, status) }
}

function linkSession({ config, ticket, text }: ChangeContext, { sessionId, stage }: ChangeOf<'linkSession'>): Applied {
  const next = setField(text, 'sessions', [...new Set([...ticket.sessions, sessionId])])
  const move = stage && stage !== ticket.stage && canMove(ticket, stage, config)
  return { text: move ? setField(next, 'stage', stage) : next }
}

function unlinkSession({ ticket, text }: ChangeContext, { sessionIds }: ChangeOf<'unlinkSession'>): Applied {
  const rest = ticket.sessions.filter((id) => !sessionIds.includes(id))
  if (rest.length === ticket.sessions.length) return { text }
  return { text: rest.length ? setField(text, 'sessions', rest) : removeField(text, 'sessions') }
}

function moveToStage({ config, ticket, text }: ChangeContext, stage: string): Applied {
  const refusal = moveRefusal(ticket, stage, config)
  // Geschlossene und archivierte wie bisher als `column`; `triage` mit eigenem Grund.
  if (refusal) return { refused: refusal === 'triage' ? 'triage' : 'column' }
  return { text: setField(text, 'stage', stage) }
}

/** Je Art der Änderung, was sie mit dem Text des Tickets macht, oder warum sie nicht geht. */
const changeHandlers: ChangeHandlers = {
  archive: ({ ticket, text }) => ({ text: isArchived(ticket) ? text : archiveTicket(text, statusOf(ticket)) }),
  restore: ({ ticket, text }) => ({ text: isArchived(ticket) ? restoreTicket(text, ticket.archivedFrom) : text }),
  wontfix: ({ ticket, text }, { note }) => ({
    text: isOpenWork(ticket) ? sunsetTicket(text, statusOf(ticket), note) : text
  }),
  revive: ({ ticket, text, language }, { date }) => ({
    text:
      ticket.status === 'wontfix' && ticket.sunsetFrom
        ? reviveTicket(text, ticket.sunsetFrom, reviveNotes[language](date, ticket.sunsetFrom))
        : text
  }),
  stage: (context, { stage }) => moveToStage(context, stage),
  criterion: ({ ticket, text }, change) =>
    withCriterion(ticket, change, (index) => setCriterion(text, index, change.checked)),
  criterionPlan: ({ ticket, text }, change) =>
    withCriterion(ticket, change, (index) => setCriterionPlan(text, index, change.plan)),
  addCriterion: ({ text, language }, { label, plan }) => ({
    text: addCriterion(text, label, fileHeadings[language].criteria, plan)
  }),
  removeCriterion: ({ ticket, text }, change) => withCriterion(ticket, change, (index) => removeCriterion(text, index)),
  review: reviewWrite,
  resolve: resolveIfAllowed,
  reopen: ({ ticket, text }) => ({ text: isClosed(ticket) ? reopenTicket(text, ticket.resolvedFrom) : text }),
  addReference: (context, { path }) => addReference(context, path),
  removeReference: (context, { path }) => removeReference(context, path),
  status: (context, { status }) => setManualStatus(context, status),
  linkSession,
  unlinkSession
}

/**
 * Wendet `change` auf `text` an, den Text von `ticket`. Die Fakten kommen aus
 * `factsNeeded`; fehlt einer, gilt eine Referenz als draußen, das Board als
 * leer und das Feature als aktiv. Gleicher Text heißt: nichts zu tun.
 */
export function applyTicketChange(
  ticket: Ticket,
  text: string,
  change: Change,
  facts: ChangeFacts,
  config: WorkflowConfig,
  language: Language
): Applied {
  const handler = changeHandlers[change.kind] as (context: ChangeContext, change: Change) => Applied
  return handler({ ticket, text, facts, config, language }, change)
}

/** Was ein neues Ticket mitbringt. `bug`: die Angaben eines Bugs, je ein Abschnitt; `images` nur dazu. */
export interface NewTicket {
  /** Der Ordnername; `null`: ohne Feature, dann im Feature „Ohne Feature“ (`ensureWithoutFeature`). */
  feature: string | null
  title: string
  type: string
  description: string
  criteria?: readonly NewCriterion[] | undefined
  bug?: { actual: string; expected: string; steps: string } | undefined
  images?: readonly TicketImage[] | undefined
}

/** Der Text eines neuen Tickets. Ein Bug bekommt seine Abschnitte, die Bilder unter „Was passiert“. */
export function newTicketText(
  input: NewTicket,
  number: string,
  imageNames: readonly string[],
  language: Language
): string {
  const headings = fileHeadings[language]
  const bug = input.bug
  const pictures = imageNames
    .map((file, index) => `![${screenshotAlts[language](index + 1)}](${TICKET_ASSETS}/${file})`)
    .join('\n')
  return ticketMarkdown({
    number,
    title: input.title,
    type: input.type,
    description: input.description,
    status: 'needs-triage',
    criteriaHeading: headings.criteria,
    // Das Kriterium zu den Schritten nur, wenn es Schritte gibt.
    criteria: input.criteria ?? (bug ? bugCriteria[language].slice(0, bug.steps.trim() ? 2 : 1) : undefined),
    sections: bug && [
      { heading: headings.actual, body: pictures ? `${bug.actual.trim()}\n\n${pictures}` : bug.actual },
      { heading: headings.expected, body: bug.expected },
      { heading: headings.steps, body: bug.steps }
    ]
  })
}
