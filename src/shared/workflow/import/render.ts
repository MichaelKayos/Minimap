/**
 * Der Text der Dateien, die ein Import anlegt (Spec anforderungen-importieren,
 * Entscheidung 8; Format `docs/agents/issue-tracker.md`): `spec.md` je Feature
 * und ein Ticket je Eintrag. Die Frontmatter trägt nur, was das Board nicht aus
 * den Trackerzeilen liest; die übrige Frontmatter der Quelle steht als Liste
 * unter „Herkunft“. Zeilen im Quelltext, die das Board als Angabe lesen würde
 * und die keine eigene Zeile davor schon belegt, werden unsichtbar entschärft
 * (`&#58;` statt `:`, gezeigt wird derselbe Doppelpunkt).
 */
import { folderSlug, headingText } from '../new-markdown'
import { IMPORTED_BUCKET } from './bucket'
import type { PlannedFeature, PlannedTicket } from './plan-model'
import type { ImportOriginField } from './source'
import { IMPORTED_FROM, SOURCE_ID } from './existing'
import { rewriteLinks, type LinkTargets } from './rewrite-links'

/** Texte der Dateien in der Sprache der App. */
export interface ImportFileLabels {
  /** Die Überschrift der Kriterien, wie das Board sie schreibt (`fileHeadings`). */
  criteria: string
  /** Die Überschrift des Abschnitts mit der übrigen Frontmatter. */
  origin: string
  /** Der Satz oben im Text eines Tickets der vierten Stufe. */
  partOf: (number: string) => string
}

const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim()

/** Ein Wert der Frontmatter in doppelten Anführungszeichen (JSON ist gültiges YAML). */
const yaml = (key: string, value: string): string => `${key}: ${JSON.stringify(value)}`

const FENCE = /^[ \t]*(?:```|~~~)/
/**
 * Was der Leser im Text sucht (`legacyField`: erste Zeile, am Zeilenanfang, auch
 * fett) und keine eigene Zeile davor belegt: Im Ticket stehen Status und Typ
 * immer vorne, die Beschreibung nur mit Wert, Abhängigkeiten nie; in `spec.md`
 * steht der Status nur bei einem eingestellten Feature, der Grund nie.
 */
const TICKET_GUARDED = ['What to build', 'Blocked by'] as const
const SPEC_GUARDED = ['Status', 'Sunset reason'] as const
const guardedLine = (labels: readonly string[]) => new RegExp(`^(\\*\\*)?(${labels.join('|')}):`, 'i')
const CRITERIA_HEADING = /^(#{1,6})[ \t]+(?:Akzeptanzkriterien|Acceptance criteria)[ \t]*:?[ \t]*$/i

/**
 * Der Text der Quelle: Trackerzeilen entschärft, die Überschrift der
 * Akzeptanzkriterien in der des Boards, ein offener Code-Block geschlossen
 * (sonst verbärge er alles danach). In Code-Blöcken bleibt alles, wie es ist.
 */
export function importedBody(body: string, criteria: string, guarded: readonly string[] = TICKET_GUARDED): string {
  const tracker = guardedLine(guarded)
  let fenced = false
  const lines = body.split('\n').map((line) => {
    if (FENCE.test(line)) fenced = !fenced
    else if (!fenced) return line.replace(tracker, '$1$2&#58;').replace(CRITERIA_HEADING, `$1 ${criteria}`)
    return line
  })
  return [...lines, ...(fenced ? ['```'] : [])].join('\n').trim()
}

/** Die übrige Frontmatter als Liste; leere Werte fallen weg, ohne Wert entfällt der Abschnitt. */
function originSection(origin: readonly ImportOriginField[], heading: string): string[] {
  const filled = origin.filter(({ value }) => value.trim())
  if (!filled.length) return []
  return [`## ${heading}`, '', ...filled.map(({ key, value }) => oneLine(`- ${key}: ${value}`)), '']
}

const bodySection = (body: string | undefined, criteria: string, guarded?: readonly string[]): string[] => {
  const text = importedBody(body ?? '', criteria, guarded)
  return text ? [text, ''] : []
}

/** `spec.md` eines neuen Features. */
export function importedSpecMarkdown(feature: PlannedFeature, labels: ImportFileLabels, links?: LinkTargets): string {
  const title = oneLine(feature.title)
  return [
    '---',
    yaml('title', title),
    yaml('description', oneLine(feature.description)),
    ...(feature.epic ? [yaml('epic', feature.epic)] : []),
    ...(feature.sourcePath ? [yaml(IMPORTED_FROM, feature.sourcePath)] : []),
    ...(feature.sourceId ? [yaml(SOURCE_ID, oneLine(feature.sourceId))] : []),
    ...(feature.bucket ? [yaml(IMPORTED_BUCKET, feature.bucket)] : []),
    '---',
    '',
    `# ${headingText(title)}`,
    '',
    ...(feature.sunset ? ['**Status:** sunset', ''] : []),
    ...bodySection(
      rewriteLinks(feature.body ?? '', { folder: feature.folder, ticket: false }, links),
      labels.criteria,
      SPEC_GUARDED
    ),
    ...originSection(feature.origin ?? [], labels.origin)
  ].join('\n')
}

/** Ein neues Ticket im Format des Trackers. */
export function importedTicketMarkdown(
  ticket: PlannedTicket,
  labels: ImportFileLabels,
  at?: { folder: string; links: LinkTargets }
): string {
  const description = oneLine(ticket.description)
  return [
    '---',
    yaml(IMPORTED_FROM, ticket.sourcePath),
    ...(ticket.sourceId ? [yaml(SOURCE_ID, oneLine(ticket.sourceId))] : []),
    ...(ticket.sunsetFrom ? [yaml('sunset_from', ticket.sunsetFrom)] : []),
    '---',
    '',
    `# ${ticket.number}: ${headingText(ticket.title)}`,
    '',
    ...(description ? [`**What to build:** ${description}`, ''] : []),
    `**Type:** ${ticket.ticketType}`,
    '',
    `**Status:** ${ticket.status}`,
    '',
    ...(ticket.partOf ? [labels.partOf(ticket.partOf), ''] : []),
    ...bodySection(
      at ? rewriteLinks(ticket.body, { folder: at.folder, ticket: true }, at.links) : ticket.body,
      labels.criteria
    ),
    ...originSection(ticket.origin, labels.origin),
    '## Comments',
    ''
  ].join('\n')
}

/** Der Dateiname eines Tickets in `issues/`. */
export const importedTicketFile = (ticket: Pick<PlannedTicket, 'number' | 'title'>): string =>
  `${ticket.number}-${folderSlug(ticket.title) || 'ticket'}.md`
