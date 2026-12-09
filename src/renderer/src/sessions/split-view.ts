/**
 * Die Teilung des Hauptbereichs in zwei Hälften: wo sie liegen und wie breit
 * sie sind. Reine Logik ohne Vue. Die erste Hälfte ist die Ansicht, die schon
 * im Vollbild war (`primary`), die zweite (`secondary`) das, was man an den Rand
 * zog. Wie sich die Teilung ändert, sagt `next` in `main-view.ts`.
 */
export type Side = 'left' | 'right'
export type Half = 'primary' | 'secondary'

/** Was eine Hälfte zeigt. `reading`: eine Session als Leseansicht statt als Terminal. */
export type Content =
  | { kind: 'file'; path: string }
  | { kind: 'session'; id: string; reading: boolean }

export interface SplitView {
  /** Über dieser Randzone schwebt gerade eine Datei. Noch ist nichts geöffnet. */
  hovering?: Side | undefined
  /** Geteilt: Wo die zweite Hälfte liegt und was sie zeigt. */
  second?: { side: Side; content: Content }
  /** Nur eine Hälfte bekommt die Tastatur. */
  active: Half
  /** Wo der Teiler steht, in Prozent der Breite von links. Ohne Angabe in der Mitte. */
  divider?: number
}

const opposite = (side: Side): Side => (side === 'left' ? 'right' : 'left')

/** Wo die Hälften liegen. `target`: Die freie Hälfte ist erst das Ziel. */
export function placement(view: SplitView): {
  primary: 'full' | Side
  secondary?: Side
  target: boolean
} {
  const side = view.second?.side ?? view.hovering
  if (!side) return { primary: 'full', target: false }
  return { primary: opposite(side), secondary: side, target: !view.second }
}

/** Keine Hälfte wird schmaler als so viel Prozent der Breite. */
export const minShare = 15

/**
 * Der Teiler steht jetzt bei `left` Prozent der Breite, von links gemessen.
 * Zieht die Maus weiter, bleibt er an der Grenze stehen.
 */
export function resize(view: SplitView, left: number): SplitView {
  // Ohne Teilung gibt es keinen Teiler, auch nicht in der Vorschau beim Ziehen.
  if (!view.second) return view
  return { ...view, divider: Math.min(100 - minShare, Math.max(minShare, left)) }
}

/** Wie breit die linke und die rechte Hälfte sind, in Prozent. */
export function shares(view: SplitView): { left: number; right: number } {
  const left = view.divider ?? 50
  return { left, right: 100 - left }
}

/** Geteilt, und diese Hälfte bekommt die Tastatur: Ihre Kopfzeile ist hervorgehoben. */
export function isActiveHalf(view: SplitView, half: Half): boolean {
  return !!view.second && view.active === half
}

/**
 * Die Klassen einer Hälfte im Hauptbereich: halbiert, wohin sie rückt und ob
 * sie die aktive ist. Die erste ist schon halbiert, während man zieht.
 */
export function halfClass(view: SplitView, half: Half): Record<'half' | 'at-left' | 'at-right' | 'current', boolean> {
  const layout = placement(view)
  const side = half === 'primary' ? layout.primary : layout.secondary
  return {
    half: half === 'secondary' || layout.primary !== 'full',
    'at-left': side === 'left',
    'at-right': side === 'right',
    current: half === 'primary' ? isActiveHalf(view, 'primary') : view.active === 'secondary'
  }
}

/** Der Anteil einer Hälfte am Hauptbereich als CSS-Variable; im Vollbild keiner. */
export function shareStyle(view: SplitView, half: Half): Record<string, string> {
  const layout = placement(view)
  const side = half === 'primary' ? layout.primary : layout.secondary
  if (side === undefined || side === 'full') return {}
  return { '--main-share': `${shares(view)[side]}%` }
}
