/**
 * Die Zuordnung der Sessions zu Ticket, Ticket-Typ, Feature, Epic und Ordner
 * (kosten/04), der reine Teil. Sie liefert je Knoten nur die Session-IDs; die
 * Summen faltet `sumSessions` (`cost-sum.ts`) daraus, so dass ein Zeitraum
 * (kosten/06) die Zuordnung nicht neu rechnen muss.
 *
 * Regeln: Session → Ticket über `sessions:` des Tickets, Ticket → Feature über
 * seinen Ordner, Session → Feature direkt über `sessions:` der `spec.md` (dann
 * bei keinem Ticket), Feature → Epic über `epic:`, Session → Epic über die
 * Verknüpfung aus kosten/13. Eine gestartete Session ohne eigene Verknüpfung
 * erbt die ihrer startenden (*Gestartet aus*). Was nichts davon hat, steht
 * unter „Ohne Ticket“. Status und Archiv eines Tickets spielen keine Rolle;
 * ein gelöschtes Ticket oder Epic fehlt im Stand und gibt so seine Sessions frei.
 */
import type { SessionId } from '../brands'
import type { StartedFromPairs } from '../sessions/started-from'
import { knownEpicSessions, type EpicSessions } from '../workflow/epic-sessions'
import { unlistedEpicIds } from '../workflow/epics'
import type { Feature, Ticket, WorkflowEpic } from '../workflow/model'

/** Der Typ eines Tickets ohne `**Type:**`. */
const DEFAULT_TICKET_TYPE = 'task'

export interface AssignmentInput {
  /** Die Sessions mit Verbrauch (die Transkript-IDs aus kosten/02 oder dem Kostenbuch). */
  sessions: readonly SessionId[]
  tickets: readonly Pick<Ticket, 'path' | 'feature' | 'type' | 'sessions'>[]
  features: readonly Pick<Feature, 'id' | 'epic' | 'sessions'>[]
  /** `epics` aus der Workflow-Konfiguration. */
  epics: readonly WorkflowEpic[]
  /** Sessions je Epic (kosten/13); unbekannte Epics fallen hier weg. */
  epicLinks: EpicSessions
  /** Nach der gestarteten Session die startende, beide unter ihrer heutigen ID. */
  startedFrom: StartedFromPairs
  /** Heutige und frühere IDs derselben Session (`Session.replaces`): Eine Verknüpfung gilt für alle. */
  continuations?: readonly { id: SessionId; replaces?: readonly SessionId[] | undefined }[]
}

/** Wo eine Session zählt. */
interface SessionPlace {
  /** Die Tickets (Pfade), bei denen sie voll zählt; mehr als eines heißt „geteilt mit n Tickets“. */
  tickets: string[]
  /** Ihre Features: über die Tickets und direkt. */
  features: string[]
  /** Ihre Epics: über die Features und direkt. */
  epics: string[]
  /** Features, an denen sie selbst hängt, nicht über ein Ticket. */
  directFeatures: string[]
  /** Epics, mit denen sie selbst verknüpft ist (kosten/13). */
  directEpics: string[]
  /** Die startende Session, wenn sie bekannt ist. */
  startedFrom?: SessionId
  /** Gesetzt, wenn die Verknüpfungen von dieser startenden Session geerbt sind. */
  inheritedFrom?: SessionId
  /** Sessions, die diese gestartet hat; sie erscheinen in ihrer Summe als eigene Posten. */
  started: SessionId[]
}

interface TicketNode {
  path: string
  feature: string
  /** `**Type:**`, ohne Angabe `task`. */
  type: string
  sessions: SessionId[]
}

interface FeatureNode {
  id: string
  /** Die Epic-ID aus `epic:`, sonst fehlt sie (dann „Ohne Epic“). */
  epic?: string
  tickets: string[]
  /** Sessions am Feature selbst; sie zählen bei keinem Ticket. */
  direct: SessionId[]
  /** Alle Sessions des Features, jede einmal. */
  sessions: SessionId[]
}

interface EpicNode {
  id: string
  features: string[]
  /** Mit dem Epic verknüpfte Sessions (kosten/13). */
  direct: SessionId[]
  /** Alle Sessions des Epics, jede einmal. */
  sessions: SessionId[]
}

export interface CostAssignment {
  /** Alle Sessions des Ordners, jede einmal. */
  folder: SessionId[]
  tickets: Record<string, TicketNode>
  features: Record<string, FeatureNode>
  epics: Record<string, EpicNode>
  /** Die Features ohne Epic und ihre Sessions, jede einmal. */
  withoutEpic: { features: string[]; sessions: SessionId[] }
  /** Je Ticket-Typ die Sessions, jede einmal je Typ. */
  types: Record<string, SessionId[]>
  /** Sessions ohne Ticket, Feature und Epic. */
  withoutTicket: SessionId[]
  sessions: Record<string, SessionPlace>
}

interface Links {
  tickets: string[]
  directFeatures: string[]
  directEpics: string[]
}

const hasLinks = (links: Links): boolean =>
  links.tickets.length + links.directFeatures.length + links.directEpics.length > 0

/** Nach jeder ID die heutige der Session. */
function canonicalIds(input: AssignmentInput): (id: SessionId) => SessionId {
  const today = new Map<SessionId, SessionId>()
  for (const { id, replaces } of input.continuations ?? []) for (const old of replaces ?? []) today.set(old, id)
  return (id) => today.get(id) ?? id
}

/** Je heutige Session-ID die Schlüssel, an denen sie hängt. */
function linkIndex(lists: Iterable<[string, readonly SessionId[]]>, canonical: (id: SessionId) => SessionId) {
  const index = new Map<SessionId, string[]>()
  for (const [key, ids] of lists)
    for (const id of new Set(ids.map(canonical))) {
      const keys = index.get(id) ?? []
      if (!keys.includes(key)) index.set(id, [...keys, key])
    }
  return (id: SessionId) => index.get(id) ?? []
}

function knownEpics(input: AssignmentInput): Set<string> {
  return new Set([...input.epics.map(({ id }) => id), ...unlistedEpicIds(input.features, input.epics)])
}

/** Die Verknüpfungen jeder Session, geerbt über *Gestartet aus*, mit Schutz vor Kreisen. */
function linkResolver(input: AssignmentInput, epics: Set<string>) {
  const canonical = canonicalIds(input)
  const ticketsOf = linkIndex(
    input.tickets.map((one) => [one.path, one.sessions]),
    canonical
  )
  const featuresOf = linkIndex(
    input.features.map((one) => [one.id, one.sessions]),
    canonical
  )
  const epicsOf = linkIndex(Object.entries(knownEpicSessions(input.epicLinks, epics)), canonical)
  const parentOf = (id: SessionId) => input.startedFrom[canonical(id)] ?? input.startedFrom[id]
  const resolved = new Map<SessionId, { links: Links; inheritedFrom?: SessionId }>()
  const resolve = (id: SessionId, visiting: Set<SessionId>): { links: Links; inheritedFrom?: SessionId } => {
    const today = canonical(id)
    const known = resolved.get(today)
    if (known) return known
    const own = { tickets: ticketsOf(today), directFeatures: featuresOf(today), directEpics: epicsOf(today) }
    const parent = parentOf(id)
    let result: { links: Links; inheritedFrom?: SessionId } = { links: own }
    if (!hasLinks(own) && parent && !visiting.has(canonical(parent))) {
      const inherited = resolve(parent, new Set([...visiting, today])).links
      if (hasLinks(inherited)) result = { links: inherited, inheritedFrom: parent }
    }
    resolved.set(today, result)
    return result
  }
  return { resolve: (id: SessionId) => resolve(id, new Set()), parentOf, canonical }
}

function push<K extends string>(into: Record<K, SessionId[]>, key: K, id: SessionId): void {
  const list = (into[key] ??= [])
  if (!list.includes(id)) list.push(id)
}

/** Die Zuordnung aller Sessions zu den Knoten des Boards. */
export function assignCosts(input: AssignmentInput): CostAssignment {
  const epicIds = knownEpics(input)
  const { resolve, parentOf, canonical } = linkResolver(input, epicIds)
  const result = emptyAssignment(input, epicIds)
  const sessions = [...new Set(input.sessions)]
  for (const id of sessions) {
    const { links, inheritedFrom } = resolve(id)
    const place = placeOf(result, links)
    const parent = parentOf(id)
    if (parent) place.startedFrom = parent
    if (inheritedFrom) place.inheritedFrom = inheritedFrom
    result.sessions[id] = place
    result.folder.push(id)
    count(result, id, place)
  }
  linkStarted(result, sessions, canonical)
  return result
}

/** Trägt jede gestartete Session bei ihrem Starter ein; die Sessions je kanonischer Kennung einmal gerechnet. */
function linkStarted(result: CostAssignment, sessions: SessionId[], canonical: (id: SessionId) => string): void {
  const byCanonical = new Map<string, SessionId[]>()
  for (const id of sessions) {
    const key = canonical(id)
    byCanonical.set(key, [...(byCanonical.get(key) ?? []), id])
  }
  for (const id of sessions) {
    const parent = result.sessions[id]?.startedFrom
    if (!parent) continue
    for (const starter of byCanonical.get(canonical(parent)) ?? [])
      if (starter !== id) result.sessions[starter]?.started.push(id)
  }
}

function emptyAssignment(input: AssignmentInput, epicIds: Set<string>): CostAssignment {
  const result: CostAssignment = {
    folder: [],
    tickets: {},
    features: {},
    epics: {},
    withoutEpic: { features: [], sessions: [] },
    types: {},
    withoutTicket: [],
    sessions: {}
  }
  for (const id of epicIds) result.epics[id] = { id, features: [], direct: [], sessions: [] }
  const featureOf = (id: string, epic = ''): FeatureNode => {
    const known = result.features[id]
    if (known) return known
    const node: FeatureNode = { id, tickets: [], direct: [], sessions: [] }
    if (epic) node.epic = epic
    result.features[id] = node
    if (epic) result.epics[epic]?.features.push(id)
    else result.withoutEpic.features.push(id)
    return node
  }
  for (const one of input.features) featureOf(one.id, one.epic)
  for (const one of input.tickets) {
    if (result.tickets[one.path]) continue
    const type = one.type || DEFAULT_TICKET_TYPE
    result.tickets[one.path] = { path: one.path, feature: one.feature, type, sessions: [] }
    featureOf(one.feature).tickets.push(one.path)
  }
  return result
}

function placeOf(result: CostAssignment, links: Links): SessionPlace {
  const features = new Set<string>()
  for (const path of links.tickets) features.add(result.tickets[path]!.feature)
  for (const id of links.directFeatures) features.add(id)
  const epics = new Set<string>()
  for (const id of features) {
    const epic = result.features[id]?.epic
    if (epic) epics.add(epic)
  }
  for (const id of links.directEpics) epics.add(id)
  return {
    tickets: links.tickets,
    features: [...features],
    epics: [...epics],
    directFeatures: links.directFeatures,
    directEpics: links.directEpics,
    started: []
  }
}

function count(result: CostAssignment, id: SessionId, place: SessionPlace): void {
  for (const path of place.tickets) {
    const ticket = result.tickets[path]!
    push(ticket, 'sessions', id)
    push(result.types, ticket.type, id)
  }
  for (const feature of place.features) {
    const node = result.features[feature]!
    push(node, 'sessions', id)
    if (!node.epic) push(result.withoutEpic, 'sessions', id)
  }
  for (const feature of place.directFeatures) push(result.features[feature]!, 'direct', id)
  for (const epic of place.epics) push(result.epics[epic]!, 'sessions', id)
  for (const epic of place.directEpics) push(result.epics[epic]!, 'direct', id)
  if (!place.tickets.length && !place.features.length && !place.epics.length) result.withoutTicket.push(id)
}

/** Die Session mit allen, die sie (auch mittelbar) gestartet hat, jede einmal: der Umfang ihrer Summe mit Posten. */
export function withStarted(assignment: CostAssignment, id: SessionId): SessionId[] {
  const out: SessionId[] = []
  const visit = (one: SessionId) => {
    if (out.includes(one)) return
    out.push(one)
    for (const child of assignment.sessions[one]?.started ?? []) visit(child)
  }
  visit(id)
  return out
}
