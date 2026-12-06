/**
 * Merken, wenn eine Session dich braucht, während Minimap nicht vorn ist (U2,
 * F-6): Zahl im Fenstertitel, unter Windows ein blinkender Knopf in der
 * Taskleiste und ein Punkt auf dem Symbol, unter macOS das Dock, unter Linux
 * der Dringlichkeits-Hinweis des Fensters.
 *
 * Die Entscheidung, wann es auslöst, ist eine reine Funktion über alten und
 * neuen Stand. Nur der Wechsel *auf* „braucht dich“ zählt, nicht jede Abfrage.
 */
import type { Session } from '../shared/session'
import type { PlatformId } from './ports/host-platform'

export interface Attention {
  /** Die Sessions, die jetzt auf dich warten. */
  waiting: ReadonlySet<string>
  /** Eine kam neu dazu, und das Fenster hat keinen Fokus. */
  alert: boolean
}

/**
 * `previous`: die wartenden Sessions der letzten Abfrage dieses Fensters.
 * Fehlt er, ist es die erste: Was dann schon wartet, löst nichts aus.
 */
export function attentionOf(
  previous: ReadonlySet<string> | undefined,
  sessions: readonly Session[],
  focused: boolean
): Attention {
  const waiting = new Set(sessions
    .filter((session) => !session.archived && session.status === 'needs-you')
    .map(({ id }) => id))
  const added = !!previous && [...waiting].some((id) => !previous.has(id))
  return { waiting, alert: added && !focused }
}

/** „(2) test – Minimap“, ohne wartende Sessions „test – Minimap“ (U15). */
export function windowTitle(name: string, waiting: number): string {
  return `${waiting ? `(${waiting}) ` : ''}${name} – Minimap`
}

/** Welche Zeichen das System kennt. */
export interface AttentionSignals {
  /** Der Knopf in der Taskleiste blinkt, bis das Fenster Fokus bekommt. */
  flashFrame: boolean
  /** Ein Punkt auf dem Symbol in der Taskleiste, solange eine Session wartet. */
  overlayIcon: boolean
  /** Das Dock-Symbol springt einmal und trägt die Zahl als Plakette. */
  dock: boolean
}

/** Als Wert je System, nicht als Zweig. */
const SIGNALS: Record<PlatformId, AttentionSignals> = {
  win32: { flashFrame: true, overlayIcon: true, dock: false },
  darwin: { flashFrame: false, overlayIcon: false, dock: true },
  // Unter Linux setzt `flashFrame` den Dringlichkeits-Hinweis des Fensters.
  linux: { flashFrame: true, overlayIcon: false, dock: false }
}

export function signalsFor(host: PlatformId): AttentionSignals {
  return SIGNALS[host]
}

/** Die Farbe von „braucht dich“ (`--amber` in `App.vue`). */
export const NEEDS_YOU_COLOR = '#f0bf78'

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
