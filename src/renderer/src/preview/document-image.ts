import type { OutputOf } from '../../../shared/contract/define'
import type { preview } from '../../../shared/contract/preview'
import { sniffImageType } from '../../../shared/workflow/images'
import { documentLink } from './document-link'

/** Die Ansicht besitzt die Blob-Adresse. Ein Betrachter kann diese Daten bis zum Dokumentwechsel benutzen. */
export interface DocumentImage {
  element: HTMLImageElement
  url: string
  alt: string
  title: string
  path?: string
  blob: Blob
}

/** Auch in der großen Vorschau dürfen eingebettete Bilder einzeln höchstens 256 KiB beanspruchen. */
const maxEmbedded = 256 * 1024

export function oversized(source: string) {
  return /^data:/i.test(source) && source.length > Math.ceil(maxEmbedded / 3) * 4 + 64
}

type ImageReply = OutputOf<typeof preview.documentImage>
type Source =
  | { reason: 'external' | 'base' | 'outside' | 'too-large' | 'type' }
  | { path: string }
  | { data: Uint8Array; mimeType: string }

function embedded(source: string): Source {
  if (oversized(source)) return { reason: 'too-large' }
  const match = /^data:(image\/(?:png|jpeg|gif|webp));base64,([a-z0-9+/]+=*)$/i.exec(source)
  if (!match) return { reason: 'type' }
  try {
    const bytes = Uint8Array.from(atob(match[2]!), (char) => char.charCodeAt(0))
    if (bytes.length > maxEmbedded) return { reason: 'too-large' }
    const mimeType = sniffImageType(bytes)
    if (!mimeType || mimeType !== match[1]!.toLowerCase()) return { reason: 'type' }
    return { data: bytes, mimeType }
  } catch {
    return { reason: 'type' }
  }
}

function sourceOf(address: string, base: string | undefined): Source {
  if (/^data:/i.test(address)) return embedded(address)
  if (/^https:\/\//i.test(address)) return { reason: 'external' }
  if (!base) return { reason: 'base' }
  const path = documentLink(base, address.split(/[?#]/, 1)[0]!)?.path
  return path && path !== base ? { path } : { reason: 'outside' }
}

export async function documentImage(
  address: string,
  base: string | undefined,
  read: (path: string) => Promise<ImageReply>
) {
  const source = sourceOf(address, base)
  if (!('path' in source)) return source
  const reply = await read(source.path).catch(() => ({ reason: 'failed' }) as const)
  return 'reason' in reply ? reply : { ...reply, path: source.path }
}
