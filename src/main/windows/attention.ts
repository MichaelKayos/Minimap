/**
 * Merken, wenn eine Session dich braucht, während Minimap nicht vorn ist (U2,
 * F-6): Zahl im Fenstertitel, unter Windows ein blinkender Knopf in der
 * Taskleiste und ein Punkt auf dem Symbol, unter macOS das Dock, unter Linux
 * der Dringlichkeits-Hinweis des Fensters.
 *
 * Die Entscheidung, wann es auslöst, ist eine reine Funktion über alten und
 * neuen Stand. Nur der Wechsel *auf* „braucht dich“ zählt, nicht jede Abfrage.
 */
import type { Session } from '../../shared/session'
import type { PlatformId } from '../ports/host-platform'

interface Attention {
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
  focused: boolean,
  /** Was in Erweiterungen wartet (`showPluginAttention`). */
  plugin: readonly string[] = []
): Attention {
  const waiting = new Set<string>([
    ...sessions.filter((session) => !session.archived && session.status === 'needs-you').map(({ id }) => id),
    ...plugin
  ])
  const added = !!previous && [...waiting].some((id) => !previous.has(id))
  return { waiting, alert: added && !focused }
}

/** „(2) test – Minimap“, ohne wartende Sessions „test – Minimap“ (U15). */
export function windowTitle(name: string, waiting: number): string {
  return `${waiting ? `(${waiting}) ` : ''}${name} – Minimap`
}

/** Welche Zeichen das System kennt. */
interface AttentionSignals {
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
