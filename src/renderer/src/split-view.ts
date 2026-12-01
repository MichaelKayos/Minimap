/**
 * Die Teilung des Hauptbereichs in zwei Hälften. Reine Zustandslogik ohne Vue:
 * Die erste Hälfte ist die Ansicht, die schon im Vollbild war (`primary`), die
 * zweite (`secondary`) die Datei, die man an den Rand zog. Was die erste Hälfte
 * zeigt, weiß der Terminals-Store.
 */
export type Side = 'left' | 'right'
export type Half = 'primary' | 'secondary'

export interface SplitView {
  /** Über dieser Randzone schwebt gerade eine Datei. Noch ist nichts geöffnet. */
  hovering?: Side
  /** Geteilt: Wo die zweite Hälfte liegt und was sie zeigt. */
  second?: { side: Side; path: string }
  /** Nur eine Hälfte bekommt die Tastatur. */
  active: Half
}

/** Nichts ist geteilt. */
export const whole: SplitView = { active: 'primary' }

const opposite = (side: Side): Side => (side === 'left' ? 'right' : 'left')

/** Die Datei schwebt über einer Zone, oder mit `undefined` nicht mehr. */
export function hover(view: SplitView, side: Side | undefined): SplitView {
  // Ist schon geteilt, gibt es keine Randzonen.
  if (view.second) return view
  return { ...view, hovering: side }
}

/** Loslassen in der Randzone: Die Datei öffnet sich in der freien Hälfte. */
export function drop(view: SplitView, side: Side, path: string): SplitView {
  if (view.second) return view
  return { active: 'secondary', second: { side, path } }
}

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

/** Ein Klick in eine Hälfte macht sie aktiv. */
export function activate(view: SplitView, half: Half): SplitView {
  if (!view.second || view.active === half) return view
  return { ...view, active: half }
}

/**
 * ✕ einer Hälfte: Die andere wird wieder Vollbild. Schließt man die erste, ist
 * die zweite Datei jetzt die einzige Ansicht; `promote` nennt sie.
 */
export function close(view: SplitView, half: Half): { view: SplitView; promote?: string } {
  if (!view.second) return { view }
  return { view: whole, promote: half === 'primary' ? view.second.path : undefined }
}

/**
 * Eine Datei öffnet sich in der aktiven Hälfte. `primary`: Der Aufrufer ersetzt
 * die erste Hälfte selbst, denn sie kann auch eine Session zeigen.
 */
export function openInActive(
  view: SplitView,
  path: string
): { view: SplitView; primary: boolean } {
  if (!view.second || view.active === 'primary') return { view, primary: true }
  return { view: { ...view, second: { ...view.second, path } }, primary: false }
}
