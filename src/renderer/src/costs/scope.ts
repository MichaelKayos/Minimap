/**
 * Der Umfang einer Kostenseite (kosten/07): ob es ihn im Stoff gibt, wie er heißt
 * und was eine Ebene darüber liegt (Session → startende Session oder Ticket →
 * Feature → Epic → Kosten). Eine Session ohne Ticket führt zu ihrem Feature, ihrem
 * Epic oder zu „Ohne Ticket“. `undefined` als Umfang ist die Übersicht.
 */
import type { CostData } from '../../../shared/costs/cost-data'
import { m } from '../composables/use-i18n'
import type { CostScope } from '../frame/pages'

type Names = Pick<CostData, 'names' | 'assignment' | 'sessions'>

/**
 * Wie eine Session heißt: ihr Titel aus der Session-Liste (dort nach der Regel des Agent SDK: eigener Titel,
 * Zusammenfassung, sonst der erste Prompt), sonst der Anfang ihrer ID. Ohne Eintrag in der Liste ist das
 * eine Session, die keiner Umgebung zugeordnet ist (ihr Transkript nennt keinen `cwd`) oder die die Liste
 * noch nicht kennt; die ID unterscheidet solche Zeilen, „Unbenannte Session“ täte es nicht.
 */
export function sessionName(data: Pick<CostData, 'names'>, id: string): string {
  return data.names.sessions[id]?.title || id.slice(0, 8)
}

/** Ein Ticket mit Nummer, wie im Board: „#07 Seiten“. */
export function ticketName(data: Pick<CostData, 'names'>, path: string): string {
  const ticket = data.names.tickets[path]
  return ticket ? `#${ticket.number} ${ticket.title}` : path
}

export const featureName = (data: Pick<CostData, 'names'>, id: string): string => data.names.features[id]?.title ?? id

export const epicName = (data: Pick<CostData, 'names'>, id: string): string => data.names.epics[id]?.title ?? id

const EXISTS: { [K in CostScope['kind']]: (data: Names, scope: Extract<CostScope, { kind: K }>) => boolean } = {
  epic: (data, { id }) => !!data.assignment.epics[id],
  feature: (data, { id }) => !!data.assignment.features[id],
  ticket: (data, { id }) => !!data.assignment.tickets[id],
  session: (data, { id }) => data.sessions.some(({ sessionId }) => sessionId === id),
  'without-ticket': () => true
}

/** Ob es den Umfang im Stoff gibt; sonst zeigt die Seite „nicht gefunden“. */
export function scopeExists(data: Names, scope: CostScope): boolean {
  return (EXISTS[scope.kind] as (data: Names, scope: CostScope) => boolean)(data, scope)
}

const TITLES: { [K in CostScope['kind']]: (data: Names, scope: Extract<CostScope, { kind: K }>) => string } = {
  epic: (data, { id }) => epicName(data, id),
  feature: (data, { id }) => featureName(data, id),
  ticket: (data, { id }) => ticketName(data, id),
  session: (data, { id }) => sessionName(data, id),
  'without-ticket': () => m().costs.groups.noTicket
}

/** Der Name eines Umfangs, etwa für den Zurück-Link; ohne Umfang oder Stoff „Kosten“, ohne ihn im Stoff „… nicht gefunden“. */
export function scopeTitle(data: Names | undefined, scope: CostScope | undefined): string {
  if (!scope || !data) return m().costs.title
  if (scope.kind !== 'without-ticket' && !scopeExists(data, scope)) return m().costs.notFound[scope.kind]
  return (TITLES[scope.kind] as (data: Names, scope: CostScope) => string)(data, scope)
}

/** Das Feature, ein Epic darüber, wenn es ihn gibt; sonst die Übersicht. */
function aboveFeature(data: Names, id: string): CostScope | undefined {
  const epic = data.assignment.features[id]?.epic
  return epic && data.assignment.epics[epic] ? { kind: 'epic', id: epic } : undefined
}

function aboveSession(data: Names, id: string): CostScope | undefined {
  const place = data.assignment.sessions[id]
  const starter = place?.startedFrom
  if (starter && data.sessions.some(({ sessionId }) => sessionId === starter)) return { kind: 'session', id: starter }
  const [ticket] = place?.tickets ?? []
  if (ticket) return { kind: 'ticket', id: ticket }
  const [feature] = place?.features ?? []
  if (feature) return { kind: 'feature', id: feature }
  const [epic] = place?.epics ?? []
  return epic ? { kind: 'epic', id: epic } : { kind: 'without-ticket' }
}

const PARENTS: {
  [K in CostScope['kind']]: (data: Names, scope: Extract<CostScope, { kind: K }>) => CostScope | undefined
} = {
  epic: () => undefined,
  feature: (data, { id }) => aboveFeature(data, id),
  ticket: (data, { id }) => {
    const feature = data.assignment.tickets[id]?.feature
    return feature && data.assignment.features[feature] ? { kind: 'feature', id: feature } : undefined
  },
  session: (data, { id }) => aboveSession(data, id),
  'without-ticket': () => undefined
}

/** Eine Ebene hinauf; `undefined` ist die Übersicht „Kosten“. */
export function parentScope(data: Names, scope: CostScope): CostScope | undefined {
  return (PARENTS[scope.kind] as (data: Names, scope: CostScope) => CostScope | undefined)(data, scope)
}

/** Ein Schlüssel je Umfang, für `:key` und den Vergleich. */
export const scopeKey = (scope: CostScope | undefined): string => JSON.stringify(scope ?? null)
