/**
 * Der Punkt auf dem Symbol in der Taskleiste (Windows), solange eine Session
 * wartet (`windows/attention-window.ts` entscheidet, wann).
 */
import { nativeImage, type NativeImage } from 'electron'

/** Die Farbe von „braucht dich“ (`--amber` in `App.vue`). */
const NEEDS_YOU_COLOR = '#f0bf78'

/**
 * Ein gefüllter Kreis als Bitmap in BGRA, wie `nativeImage.createFromBitmap`
 * sie will. Der Rand ist weich, außen ist alles durchsichtig.
 */
export function dotBitmap(color: string, size: number): Buffer {
  const value = Number.parseInt(color.slice(1), 16)
  const [red, green, blue] = [(value >> 16) & 255, (value >> 8) & 255, value & 255]
  const bitmap = Buffer.alloc(size * size * 4)
  const center = size / 2
  const radius = size / 2 - 1
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const distance = Math.hypot(x + 0.5 - center, y + 0.5 - center)
      const coverage = Math.min(1, Math.max(0, radius - distance + 0.5))
      const at = (y * size + x) * 4
      bitmap[at] = blue
      bitmap[at + 1] = green
      bitmap[at + 2] = red
      bitmap[at + 3] = Math.round(coverage * 255)
    }
  }
  return bitmap
}

const DOT_SIZE = 16
let dot: NativeImage | undefined

/** Das Bild des Punkts, einmal gemalt. */
export function dotImage(): NativeImage {
  dot ??= nativeImage.createFromBitmap(dotBitmap(NEEDS_YOU_COLOR, DOT_SIZE), { width: DOT_SIZE, height: DOT_SIZE })
  return dot
}
