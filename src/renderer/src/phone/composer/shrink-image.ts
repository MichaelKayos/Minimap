/**
 * Verkleinert ein Bild vom Handy, bevor es zum Rechner geht (remote-control/51): Ein Foto hat viele MB, der Agent liest es
 * ohnehin kleiner. Neu gezeichnet verliert es auch Aufnahmeort und andere Angaben des Handys.
 */
import { IMAGE_CHARS } from '../../../../shared/remote/images'

/** Längste Kante und Güte, der Reihe nach, bis das Bild klein genug ist. */
const STEPS = [
  { edge: 2000, quality: 0.85 },
  { edge: 1600, quality: 0.75 },
  { edge: 1100, quality: 0.6 }
]

/** Die Größe, in der ein Bild mit dieser längsten Kante gezeichnet wird; nie größer als es ist. */
export function fitted({ width, height }: { width: number; height: number }, edge: number) {
  const scale = Math.min(1, edge / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** Das Bild als `data:`-Adresse; nichts, wenn der Browser es nicht lesen kann. */
export async function shrinkImage(file: Blob): Promise<string | undefined> {
  try {
    const bitmap = await createImageBitmap(file)
    try {
      for (const { edge, quality } of STEPS) {
        const canvas = document.createElement('canvas')
        const { width, height } = Object.assign(canvas, fitted(bitmap, edge))
        const context = canvas.getContext('2d')
        if (!context) return undefined
        // JPEG kennt keine Durchsicht: Ohne Grund würde sie schwarz.
        context.fillStyle = 'white'
        context.fillRect(0, 0, width, height)
        context.drawImage(bitmap, 0, 0, width, height)
        const url = canvas.toDataURL('image/jpeg', quality)
        if (url.startsWith('data:image/jpeg') && url.length <= IMAGE_CHARS) return url
      }
      return undefined
    } finally {
      bitmap.close()
    }
  } catch {
    return undefined
  }
}
