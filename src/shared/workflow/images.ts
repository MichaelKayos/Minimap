/**
 * Bilder an Bug-Tickets (workflow-board/42): was erlaubt ist, wo sie liegen und
 * woran man ihren Typ erkennt. Die Oberfläche prüft damit vor dem Anlegen,
 * der Hauptprozess noch einmal an den Bytes.
 */
import {
  MAX_TICKET_IMAGE_BYTES,
  MAX_TICKET_IMAGES,
  ticketImageExtensions,
  ticketImageTypes,
  type TicketImageType
} from './model'

/**
 * Warum ein Bild nicht ans Ticket kann, sonst `undefined`: `type` kein PNG,
 * JPEG, WebP oder GIF, `size` größer als `MAX_TICKET_IMAGE_BYTES` (oder leer),
 * `count` schon `MAX_TICKET_IMAGES` Bilder.
 */
export type TicketImageProblem = 'type' | 'size' | 'count'

export function ticketImageProblem(file: { type: string; size: number }, already = 0): TicketImageProblem | undefined {
  if (already >= MAX_TICKET_IMAGES) return 'count'
  if (!isTicketImageType(file.type)) return 'type'
  if (file.size <= 0 || file.size > MAX_TICKET_IMAGE_BYTES) return 'size'
  return undefined
}

export function isTicketImageType(type: string): type is TicketImageType {
  return (ticketImageTypes as readonly string[]).includes(type)
}

/** Der Typ nach den ersten Bytes, `undefined`, wenn es keins der erlaubten Formate ist. */
export function sniffImageType(data: Uint8Array): TicketImageType | undefined {
  const starts = (...bytes: number[]): boolean => bytes.every((byte, index) => data[index] === byte)
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png'
  if (starts(0xff, 0xd8, 0xff)) return 'image/jpeg'
  if (starts(0x47, 0x49, 0x46, 0x38)) return 'image/gif'
  if (starts(0x52, 0x49, 0x46, 0x46) && data[8] === 0x57 && data[9] === 0x45 && data[10] === 0x42 && data[11] === 0x50)
    return 'image/webp'
  return undefined
}

/** Der Typ nach der Endung einer Datei, für das Lesen in den Details. */
export function imageTypeOfPath(path: string): TicketImageType | undefined {
  const extension = /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase()
  if (extension === 'jpeg') return 'image/jpeg'
  return ticketImageTypes.find((type) => ticketImageExtensions[type] === extension)
}

/** Der Name der Datei: `NN-<slug>-<i>.<ext>` im Ordner `issues/assets/`, `index` ab 1. */
export function ticketImageName(number: string, slug: string, index: number, type: TicketImageType): string {
  return `${number}-${slug}-${index}.${ticketImageExtensions[type]}`
}

/** Der Ordner der Bilder, neben den Tickets. */
export const TICKET_ASSETS = 'assets'
