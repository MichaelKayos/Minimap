/**
 * Der Text neuer Dateien des Trackers: `spec.md` eines Features und ein neues
 * Ticket, dazu der Ordnername aus einem Namen. Was das Board darin lesen
 * würde, ohne dass es gemeint ist, wird entschärft.
 */
import { planLine, type CheckPlan } from './check-plan'
import { toLf } from '../text-shape'

/** Eine Überschrift, die Markdown-Zeichen im Namen nicht auswertet. */
export function headingText(title: string): string {
  return title
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\\`*_[\]<>!#]/g, '\\$&')
}

/** Der Text einer neuen `spec.md`. */
export function featureMarkdown(title: string, description: string, ticketsHeading: string): string {
  title = title.replace(/\s+/g, ' ').trim()
  const header = [
    '---',
    `title: ${JSON.stringify(title)}`,
    ...(description ? [`description: ${JSON.stringify(description)}`] : []),
    '---',
    ''
  ]
  // Die Beschreibung nur im Frontmatter.
  return [...header, `# ${headingText(title)}`, '', `## ${ticketsHeading}`, '', '[issues/](issues/)', ''].join('\n')
}

/**
 * Freier Text für einen Abschnitt eines neuen Tickets. Zeilen, die das Board
 * als Kriterium, Status oder Überschrift lesen würde, werden entschärft.
 */
function sectionBody(text: string): string {
  return toLf(text)
    .split('\n')
    .map((line) =>
      line
        .trimEnd()
        .replace(/^(\s*[-*+]\s+)\[([ xX])\]/, '$1\\[$2]')
        .replace(/^(\s*)(#{1,6}\s)/, '$1\\$2')
        .replace(/^(\s*)(\*\*)?(Status|Type|Blocked by|What to build):/i, '$1\\$2$3:')
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export type NewCriterion = string | { label: string; plan?: CheckPlan | undefined }

export function criterionMarkdown(input: NewCriterion): string {
  const { label, plan } = typeof input === 'string' ? { label: input, plan: undefined } : input
  return '- [ ] ' + label.replace(/\s+/g, ' ').trim() + (plan ? '\n  - ' + planLine(plan) : '')
}

/** Der Text eines neuen Tickets im Format des Trackers. */
export function ticketMarkdown(input: {
  number: string
  title: string
  type: string
  description: string
  status: string
  criteriaHeading: string
  criteria?: readonly NewCriterion[] | undefined
  /** Abschnitte vor den Kriterien, etwa die eines Bugs. Leere fallen weg. */
  sections?: readonly { heading: string; body: string }[] | undefined
}): string {
  const description = input.description.replace(/\s*\n\s*/g, ' ').trim()
  const sections = (input.sections ?? [])
    .map(({ heading, body }) => ({ heading, body: sectionBody(body) }))
    .filter(({ body }) => body)
  return [
    `# ${input.number}: ${headingText(input.title.trim())}`,
    '',
    `**What to build:** ${description}`,
    '',
    `**Type:** ${input.type}`,
    '',
    `**Status:** ${input.status}`,
    '',
    ...sections.flatMap(({ heading, body }) => [`## ${heading}`, '', body, '']),
    `## ${input.criteriaHeading}`,
    '',
    ...(input.criteria?.length ? [...input.criteria.map(criterionMarkdown), ''] : []),
    '## Comments',
    ''
  ].join('\n')
}

/** Ein Ordnername aus einem Namen: klein, ohne Umlaute und Sonderzeichen. */
export function folderSlug(title: string, length = 40): string {
  return title
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, length)
    .replace(/^-+|-+$/g, '')
}
