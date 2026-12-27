/**
 * Verknüpfungen einer Interaktion mit Feature und Ticket (agent-driven-interactions/19, Q44): automatisch über die
 * Session, die sie anlegte (hängt die Session an einem Ticket oder Feature, `sessions:` im Frontmatter, hängt die
 * Interaktion dort mit), und von Hand im App-Rahmen. Eine Verknüpfung von Hand steht in den App-Daten
 * (`interaction-links.json`), nie in Ticket oder `spec.md`: Die Dateien des Projekts bleiben unverändert. Schreiben
 * ins Projekt ist die geprüfte Übernahme (Ticket 38), die ein verknüpftes Ticket als Ziel anbietet.
 *
 * Ein Ticket heißt nach seinem Pfad relativ zur Umgebung (wie `Ticket.path`), ein Feature nach seinem Ordnernamen
 * (`Feature.id`). Ob es das Ziel gibt, entscheidet die Oberfläche beim Zeigen; ein verschwundenes Ziel bleibt als
 * Pfad stehen, bis der Nutzer es löst.
 */
import * as v from 'valibot'

/** Höchstens so viele Verknüpfungen von Hand hat eine Interaktion. */
export const MAX_MANUAL_LINKS = 20

/** Ein Name ohne `/`, `\` und Steuerzeichen, nicht `.` oder `..`. */
const featureIdSchema = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.maxLength(200),
  v.check((name) => name !== '.' && name !== '..' && !/[\\/]/.test(name)),
  v.check((name) => Array.from(name).every((char) => char >= ' '))
)

/** Ein Ticket: relativ, mit `/`, ohne `..`, unter `issues/` mit Nummer (`docs/agents/issue-tracker.md`). */
const ticketPathSchema = v.pipe(
  v.string(),
  v.maxLength(1_024),
  v.regex(/^(?!\/)(?!(?:.*\/)?\.\.?(?:\/|$))[^\\:]*(?:^|\/)issues\/\d{2,}-[^/\\:]+\.md$/),
  v.check((path) => Array.from(path).every((char) => char >= ' '))
)

export const linkTargetSchema = v.variant('kind', [
  v.object({ kind: v.literal('feature'), feature: featureIdSchema }),
  v.object({ kind: v.literal('ticket'), path: ticketPathSchema })
])
export type LinkTarget = v.InferOutput<typeof linkTargetSchema>

/** Wie eine Verknüpfung entstand: über die Session (`auto`) oder im Rahmen (`manual`). */
type LinkSource = 'auto' | 'manual'

export interface InteractionLink {
  target: LinkTarget
  source: LinkSource
}

export const sameTarget = (a: LinkTarget, b: LinkTarget): boolean =>
  a.kind === 'feature' ? b.kind === 'feature' && a.feature === b.feature : b.kind === 'ticket' && a.path === b.path

/** Die gespeicherten Verknüpfungen einer Interaktion: ungültige Einträge und Doppelte fallen weg. */
export function readManualLinks(raw: unknown): LinkTarget[] {
  if (!Array.isArray(raw)) return []
  const read: LinkTarget[] = []
  for (const entry of raw) {
    const parsed = v.safeParse(linkTargetSchema, entry)
    if (parsed.success && !read.some((one) => sameTarget(one, parsed.output))) read.push(parsed.output)
  }
  return read.slice(0, MAX_MANUAL_LINKS)
}

/** Was die Rechnung über Feature und Tickets braucht, ohne das ganze Modell des Boards. */
interface BoardTicket {
  path: string
  feature: string
  sessions: readonly string[]
}
interface BoardFeature {
  id: string
  sessions: readonly string[]
}

/**
 * Die Verknüpfungen einer Interaktion: automatisch jedes Ticket und Feature, an dem ihre Session hängt (unter einer
 * ihrer IDs `sessionIds`: der heutigen und denen, die sie nach `/bg` oder einem Wechsel ersetzt), dazu die von Hand,
 * die keine automatische wiederholen; automatische zuerst.
 */
export function linksOf(
  sessionIds: readonly string[],
  manual: readonly LinkTarget[],
  tickets: readonly BoardTicket[],
  features: readonly BoardFeature[]
): InteractionLink[] {
  const holds = (sessions: readonly string[]) => sessions.some((id) => sessionIds.includes(id))
  const auto: LinkTarget[] = [
    ...features.filter((feature) => holds(feature.sessions)).map((feature) => featureTarget(feature.id)),
    ...tickets.filter((ticket) => holds(ticket.sessions)).map((ticket) => ticketTarget(ticket.path))
  ]
  return [
    ...auto.map((target) => ({ target, source: 'auto' as const })),
    ...manual
      .filter((target) => !auto.some((one) => sameTarget(one, target)))
      .map((target) => ({ target, source: 'manual' as const }))
  ]
}

const featureTarget = (feature: string): LinkTarget => ({ kind: 'feature', feature })
const ticketTarget = (path: string): LinkTarget => ({ kind: 'ticket', path })

/** Trifft die Verknüpfung das Ticket `path`? */
export const linksTicket = (link: InteractionLink, path: string): boolean =>
  link.target.kind === 'ticket' && link.target.path === path

/**
 * Trifft die Verknüpfung das Feature `featureId`: direkt oder über eines seiner Tickets? Ein Ticket, das das Board
 * nicht mehr kennt, ordnet der Pfad zu (`<Basis>/<Feature>/issues/…`).
 */
export function linksFeature(link: InteractionLink, featureId: string, tickets: readonly BoardTicket[]): boolean {
  const { target } = link
  if (target.kind === 'feature') return target.feature === featureId
  const ticket = tickets.find((one) => one.path === target.path)
  return ticket ? ticket.feature === featureId : target.path.split('/').at(-3) === featureId
}
