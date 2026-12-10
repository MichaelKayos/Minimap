/**
 * Der Auftrag eines Tickets für die Übersicht der Details, ohne Oberfläche:
 * Abschnitte mit Text oder Bild, nummerierte Schritte als Liste, verlinkte
 * Bilder neben dem Text statt als Markdown darin (workflow-board/42).
 */
import { markdownImages } from '../../../../shared/workflow/markdown'
import type { Ticket } from '../../../../shared/workflow/model'
import { bugSectionKey } from '../../../../shared/workflow/prompt'
import { numberedSteps } from '../../workflow/workflow-notices'

type MarkdownImage = ReturnType<typeof markdownImages>[number]

/** Ein Markdown-Bild, wie `markdownImages` es findet; im Text wird es entfernt. */
const IMAGE = /!\[[^\]]*\]\(\s*(?:<[^>]+>|[^\s)]+)(?:\s+"[^"]*")?\s*\)/g

/** Der Text ohne Bilder, leere Zeilen danach zusammengefasst; die Bilder daneben. */
export function splitImages(text: string): { text: string; images: MarkdownImage[] } {
  const images = markdownImages(text)
  if (!images.length) return { text: text.trim(), images }
  const rest = text
    .replace(IMAGE, '')
    .split('\n')
    .map((line) => line.replace(/\s+$/, ''))
    .join('\n')
  return { text: rest.replace(/\n{3,}/g, '\n\n').trim(), images }
}

interface BriefSection {
  heading: string
  body: string
  images: MarkdownImage[]
  key: ReturnType<typeof bugSectionKey>
  /** Die Schritte zum Nachstellen als Liste, wenn sie nummeriert sind. */
  steps: string[] | undefined
}

/** Abschnitte mit Text oder Bild; Schritte als Liste, wenn sie nummeriert sind. */
export function briefSections(ticket: Pick<Ticket, 'sections'>): BriefSection[] {
  return ticket.sections
    .filter(({ body }) => body.trim())
    .map(({ heading, body }) => {
      const key = bugSectionKey(heading)
      const { text, images } = splitImages(body)
      return { heading, body: text, images, key, steps: key === 'steps' && text ? numberedSteps(text) : undefined }
    })
}

/** Bei einem Bug steht „Was passiert“ schon als Abschnitt da; die Beschreibung wiederholte es nur. */
export function showsLead(ticket: Pick<Ticket, 'description'>, sections: readonly BriefSection[]): boolean {
  return !!ticket.description.trim() && !sections.some(({ key }) => key === 'actual')
}
