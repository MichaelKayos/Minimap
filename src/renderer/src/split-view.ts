/**
 * Die Teilung des Hauptbereichs in zwei Hälften. Reine Zustandslogik ohne Vue:
 * Die erste Hälfte ist die Ansicht, die schon im Vollbild war (`primary`), die
 * zweite (`secondary`) die Datei, die man an den Rand zog. Was die erste Hälfte
 * zeigt, weiß der Terminals-Store.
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

/** Nichts ist geteilt. */
export const whole: SplitView = { active: 'primary' }

const opposite = (side: Side): Side => (side === 'left' ? 'right' : 'left')

/** Die Datei schwebt über einer Zone, oder mit `undefined` nicht mehr. */
export function hover(view: SplitView, side: Side | undefined): SplitView {
  // Ist schon geteilt, gibt es keine Randzonen.
  if (view.second) return view
  return { ...view, hovering: side }
}

/** Loslassen in der Randzone: Datei oder Session öffnet sich in der freien Hälfte. */
export function drop(view: SplitView, side: Side, content: Content): SplitView {
  if (view.second) return view
  return { active: 'secondary', second: { side, content } }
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
 * die zweite Hälfte jetzt die einzige Ansicht; `promote` nennt sie.
 */
export function close(view: SplitView, half: Half): { view: SplitView; promote?: Content | undefined } {
  if (!view.second) return { view }
  return { view: whole, promote: half === 'primary' ? view.second.content : undefined }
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
  return { view: { ...view, second: { ...view.second, content: { kind: 'file', path } } }, primary: false }
}

/** Die Session in der zweiten Hälfte, ob als Terminal oder zum Lesen. */
export function secondSessionId(view: SplitView): string | undefined {
  const content = view.second?.content
  return content?.kind === 'session' ? content.id : undefined
}

/** Die zweite Hälfte zeigt etwas anderes. Ohne Teilung bleibt alles. */
export function replaceSecond(view: SplitView, content: Content): SplitView {
  return view.second ? { ...view, second: { ...view.second, content } } : view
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
