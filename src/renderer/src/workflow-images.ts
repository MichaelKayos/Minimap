/**
 * Bilder in Tickets (workflow-board/42): Die Details zeigen sie über eine
 * `blob:`-Adresse aus den Bytes, die der Hauptprozess liest, wie die Vorschau
 * Bilder zeigt (FilePreview.vue). So braucht es kein eigenes Protokoll und
 * keinen Zugriff auf `file:`. Wer eine Adresse bekommt, gibt sie mit
 * `URL.revokeObjectURL` wieder frei, etwa beim Ausblenden.
 */
import { markdownImages, type MarkdownImage } from '../../shared/workflow/markdown'
import { isTicketImageType, ticketImageProblem, type TicketImageProblem } from '../../shared/workflow/images'
import { MAX_TICKET_IMAGE_BYTES, MAX_TICKET_IMAGES, type TicketImage } from '../../shared/workflow/model'
import { api } from './app/api'
import { m } from './i18n'

export { markdownImages, type MarkdownImage }

/** Ein Bild zum Anzeigen, oder warum es fehlt, mit Text für die Oberfläche. */
export type LoadedTicketImage = { url: string } | { problem: 'missing' | 'refused' | 'tooLarge' | 'failed'; text: string }

/**
 * Lädt ein Bild aus einem Ticket. `src` wie im Markdown (`assets/03-x-1.png`),
 * relativ zum Ordner des Tickets `ticketPath`.
 */
export async function loadTicketImage(ticketPath: string, src: string): Promise<LoadedTicketImage> {
  const words = m().workflow.images
  try {
    const file = await api.workflow.ticketImage({ ticket: ticketPath, src })
    if (file.kind === 'image') {
      return { url: URL.createObjectURL(new Blob([file.data as Uint8Array<ArrayBuffer>], { type: file.mimeType })) }
    }
    return { problem: file.kind, text: file.kind === 'tooLarge' ? words.tooLargeToShow(megabytes(MAX_TICKET_IMAGE_BYTES)) : words[file.kind] }
  } catch {
    return { problem: 'failed', text: words.refused }
  }
}

const megabytes = (bytes: number): string => `${Math.round(bytes / (1024 * 1024))} MB`

/**
 * Ein Bild aus der Zwischenablage oder per Ziehen für „Neuer Bug“: die Bytes
 * fürs Anlegen, oder warum es nicht geht, mit Text für die Oberfläche.
 * `already`: so viele Bilder hat der Dialog schon.
 */
export async function ticketImageOf(file: File, already: number): Promise<{ image: TicketImage } | { problem: TicketImageProblem; text: string }> {
  const problem = ticketImageProblem(file, already)
  const words = m().workflow.images
  if (problem) {
    const text = problem === 'type' ? words.wrongType : problem === 'size' ? words.tooBig(megabytes(MAX_TICKET_IMAGE_BYTES)) : words.tooMany(MAX_TICKET_IMAGES)
    return { problem, text }
  }
  // `ticketImageProblem` hat den Typ geprüft.
  if (!isTicketImageType(file.type)) return { problem: 'type', text: words.wrongType }
  return { image: { type: file.type, data: new Uint8Array(await file.arrayBuffer()) } }
}
