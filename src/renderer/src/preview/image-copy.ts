import type { DocumentImage } from './document-image'
import { PREVIEW_IMAGE_BYTES } from '../../../shared/explorer'

/** Für die Zwischenablage nur die sichtbaren Pixel als PNG, nie eine SVG-Datei oder einen Dateipfad. */
export async function picturePng({ element, blob }: DocumentImage): Promise<Uint8Array | undefined> {
  const { naturalWidth: width, naturalHeight: height } = element
  if (!width || !height || width * height > 16_777_216) return undefined
  if (blob.type === 'image/png') return new Uint8Array(await blob.arrayBuffer())
  const canvas = element.ownerDocument.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return undefined
  context.drawImage(element, 0, 0, width, height)
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  return png && png.size <= PREVIEW_IMAGE_BYTES ? new Uint8Array(await png.arrayBuffer()) : undefined
}
