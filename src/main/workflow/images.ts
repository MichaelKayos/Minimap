/**
 * Liest Bilder, die ein Ticket verlinkt, für die Ticket-Details
 * (workflow-board/42). Gelesen wird nur eine Datei, deren aufgelöstes Ziel in der
 * Umgebung liegt, die eine erlaubte Endung hat und deren Inhalt dazu passt.
 */
import { constants } from 'node:fs'
import { open, type FileHandle } from 'node:fs/promises'
import { imageTypeOfPath, sniffImageType } from '../../shared/workflow/images'
import { ticketAssetPath, ticketLocation } from '../../shared/workflow/markdown'
import { MAX_TICKET_IMAGE_BYTES, type TicketImageFile } from '../../shared/workflow/model'
import { relativePath } from '../../shared/workflow/paths'
import { environmentFiles as files } from '../adapters/node-files/text-files'
import { readStart } from '../explorer/preview'

/** `src` wie im Markdown, relativ zum Ordner des Tickets `ticketPath`. */
export async function readTicketImage(environmentPath: string, ticketPath: string, src: string): Promise<TicketImageFile> {
  const ticket = relativePath(ticketPath)
  if (!ticket || !ticketLocation(ticket)) return { kind: 'refused' }
  const asset = ticketAssetPath(ticket, src)
  const expected = asset ? imageTypeOfPath(asset) : undefined
  if (!asset || !expected || relativePath(asset) !== asset) return { kind: 'refused' }
  const found = await files.resolveEntry(environmentPath, asset)
  if (!found) return { kind: 'missing' }
  if (!found.target) return { kind: 'refused' }
  let file: FileHandle | undefined
  try {
    file = await open(found.target, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0))
    const stats = await file.stat()
    if (!stats.isFile()) return { kind: 'refused' }
    if (stats.size > MAX_TICKET_IMAGE_BYTES) return { kind: 'tooLarge' }
    const data = await readStart(file, stats.size)
    // Der Inhalt entscheidet, nicht die Endung: Ein PNG namens .jpg zeigt sich trotzdem.
    const mimeType = sniffImageType(data)
    return mimeType ? { kind: 'image', mimeType, data } : { kind: 'refused' }
  } catch (error) {
    return { kind: (error as NodeJS.ErrnoException).code === 'ENOENT' ? 'missing' : 'refused' }
  } finally {
    await file?.close()
  }
}
