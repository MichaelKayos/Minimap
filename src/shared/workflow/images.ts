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
import { stripBom, toLf } from '../text-shape'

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

/** Ein Bild im Markdown: `![alt](src)`. */
interface MarkdownImage {
  alt: string
  src: string
}

/**
 * Die Bilder in einem Stück Markdown, etwa im Abschnitt „Was passiert“
 * (workflow-board/42), in ihrer Folge. Ohne Bilder in Code-Blöcken.
 */
export function markdownImages(text: string): MarkdownImage[] {
  const found: MarkdownImage[] = []
  let fence = false
  for (const line of toLf(stripBom(text)).split('\n')) {
    if (/^[ \t]*(?:```|~~~)/.test(line)) {
      fence = !fence
      continue
    }
    if (fence) continue
    for (const match of line.matchAll(/!\[([^\]]*)\]\(\s*(?:<([^>]+)>|([^\s)]+))(?:\s+"[^"]*")?\s*\)/g)) {
      found.push({ alt: match[1]!.trim(), src: (match[2] ?? match[3])!.trim() })
    }
  }
  return found
}

/**
 * Der Pfad eines Bildes aus einem Ticket, relativ zur Umgebung: `src` gilt
 * relativ zum Ordner des Tickets (`assets/03-x-1.png` → `<root>/<feature>/issues/assets/03-x-1.png`).
 * `undefined` für Adressen (`https:`, `data:`), absolute Pfade und Wege aus
 * der Umgebung hinaus.
 */
export function ticketAssetPath(ticketPath: string, src: string): string | undefined {
  let value = src.trim().replace(/[?#].*$/, '')
  try {
    value = decodeURI(value)
  } catch {
    return undefined
  }
  if (!value || /^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('/') || value.startsWith('\\')) return undefined
  const parts = ticketPath.split('/').slice(0, -1)
  for (const part of value.replace(/\\/g, '/').split('/')) {
    if (!part || part === '.') continue
    if (part === '..') {
      if (!parts.length) return undefined
      parts.pop()
    } else parts.push(part)
  }
  return parts.length ? parts.join('/') : undefined
}
