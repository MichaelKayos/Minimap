/**
 * Liest Bilder, die ein Ticket verlinkt, für die Ticket-Details
 * (workflow-board/42). Gelesen wird nur eine Datei, deren aufgelöstes Ziel in der
 * Umgebung liegt, die eine erlaubte Endung hat und deren Inhalt dazu passt.
 */
import type { AbsolutePath } from '../../shared/brands'
import { imageTypeOfPath, sniffImageType } from '../../shared/workflow/images'
import { ticketAssetPath, ticketLocation } from '../../shared/workflow/markdown'
import { MAX_TICKET_IMAGE_BYTES, type TicketImageFile } from '../../shared/workflow/model'
import { relativePath } from '../../shared/workflow/paths'
import type { EnvironmentFiles } from '../ports/environment-files'

/** `src` wie im Markdown, relativ zum Ordner des Tickets `ticketPath`. */
export async function readTicketImage(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  ticketPath: string,
  src: string
): Promise<TicketImageFile> {
  const ticket = relativePath(ticketPath)
  if (!ticket || !ticketLocation(ticket)) return { kind: 'refused' }
  const found = ticketAssetPath(ticket, src)
  const expected = found ? imageTypeOfPath(found) : undefined
  // Nur ein Pfad, der schon bereinigt ist.
  const asset = found === undefined ? undefined : relativePath(found)
  if (!asset || !expected || asset !== found) return { kind: 'refused' }
  const read = await files.readBytes(environmentPath, asset, MAX_TICKET_IMAGE_BYTES)
  if ('reason' in read) {
    switch (read.reason) {
      case 'missing':
        return { kind: 'missing' }
      case 'too-large':
        return { kind: 'tooLarge' }
      // Ein Verweis nach außen ist da, aber nicht zu lesen; ein Ordner des Pfads, der hinausführt, findet nichts.
      case 'outside':
        return (await files.kind(environmentPath, asset, { follow: false })) === 'link'
          ? { kind: 'refused' }
          : { kind: 'missing' }
      case 'not-a-file':
      case 'failed':
        return { kind: 'refused' }
    }
  }
  // Der Inhalt entscheidet, nicht die Endung: Ein PNG namens .jpg zeigt sich trotzdem.
  const mimeType = sniffImageType(read.data)
  return mimeType ? { kind: 'image', mimeType, data: read.data } : { kind: 'refused' }
}
