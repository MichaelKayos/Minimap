/**
 * Die Szene: was ein Diagrammtyp zeichnen lässt, in Kästen, Grenzen, Linien und Lebenslinien, fertig angeordnet und
 * umgebrochen. Ein Typ rechnet nur diese Daten aus; Farben, Hervorhebung und SVG macht `scene-svg.ts` für alle gleich.
 */
import type { C4Point, C4Rect } from '../interactions/c4/route'

/** Die Rolle eines Kastens; das Farbschema gibt ihr die Farbe. */
export type SceneTone = 'focus' | 'person' | 'system' | 'inner'

export interface SceneBox extends C4Rect {
  id: string
  tone: SceneTone
  /** Die Art über dem Namen, etwa „Container“; leer in einem Bild ohne Fachwörter. */
  kind: string
  label: readonly string[]
  /** Die Technik unter dem Namen. */
  note?: string | undefined
  body: readonly string[]
  /** Ohne Beleg im Projekt: gestrichelt und mit dem Wort dafür. */
  assumed: boolean
  centered: boolean
  /** Der ganze Text für Vorlesehilfen, auch was der Kasten kürzt. */
  title: string
}

export interface SceneGroup extends C4Rect {
  id: string
  label: string
  kind: string
  /** Wo der Name in der Kopfzeile beginnt; er weicht einer Linie aus, die durch den Kopf läuft. */
  headX: number
}

export interface SceneLabel {
  /** Die freie Fläche der Beschriftung. */
  area: C4Rect
  action: readonly string[]
  protocol: readonly string[]
  /** Mitten in der Fläche, über und unter einer waagerechten Linie, rechts oder links neben einer senkrechten. */
  place: 'center' | 'around' | 'beside' | 'before'
  /** Ein Grund unter dem Text, wo ihn andere Linien kreuzen. */
  backdrop: boolean
}

export interface SceneLine {
  /** Unter diesen IDs hebt der Fokus die Linie hervor. */
  ids: readonly string[]
  from: string
  to: string
  points: readonly C4Point[]
  /** Die ganze Verbindung als Satz, für Vorlesehilfen und die Liste unter dem Bild. */
  title: string
  /** Ohne Beleg im Projekt: gestrichelt. */
  assumed: boolean
  label: SceneLabel
}

/** Die gestrichelte Lebenslinie eines Beteiligten im Ablauf. */
interface SceneGuide {
  id: string
  x: number
  top: number
  bottom: number
}

export interface Scene {
  width: number
  height: number
  boxes: readonly SceneBox[]
  groups: readonly SceneGroup[]
  lines: readonly SceneLine[]
  guides: readonly SceneGuide[]
}

/** Schriftgrößen und Innenabstand der Kästen, so groß, dass ein Bild auch auf 800 Pixel verkleinert lesbar bleibt. */
export const TEXT = { kind: 13, label: 18, focus: 24, note: 13, body: 15, padX: 14, padY: 13 }
/** Bis zu dieser Breite bleibt der Text eines auf 800 Pixel verkleinerten Bilds mindestens 8 Pixel groß. */
export const READABLE_WIDTH = 1500
/** Zeilenhöhen zu `TEXT`; `edge` gilt für Beschriftungen der Linien, `gap` steht nach Name und Technik. */
export const LINE = { kind: 19, label: 24, focus: 31, note: 19, body: 20, edge: 19, gap: 4 }

/** Größe und Zeilenhöhe des Namens; der des beschriebenen Systems ist größer. */
export const labelType = (tone: SceneTone): { size: number; line: number } =>
  tone === 'focus' ? { size: TEXT.focus, line: LINE.focus } : { size: TEXT.label, line: LINE.label }

/** Ob über dem Namen eine Zeile steht: die Art, das Wort für eine Annahme oder beides. */
export const hasKindRow = ({ kind, assumed }: Pick<SceneBox, 'kind' | 'assumed'>): boolean => kind !== '' || assumed

/** Die Höhe des Textes in einem Kasten, ohne Innenabstand. */
export const boxTextHeight = (box: Pick<SceneBox, 'tone' | 'kind' | 'assumed' | 'label' | 'note' | 'body'>): number =>
  (hasKindRow(box) ? LINE.kind : 0) +
  box.label.length * labelType(box.tone).line +
  (box.note === undefined ? 0 : LINE.note) +
  LINE.gap +
  box.body.length * LINE.body

/** Was hervorgehoben ist: die genannten Teile und die Enden genannter Linien; ohne Fokus alles. */
export function strongIn(scene: Pick<Scene, 'lines'>, focus: readonly string[]) {
  const named = new Set(focus)
  const isNamed = (line: SceneLine) => line.ids.some((id) => named.has(id))
  const boxes = new Set([...named, ...scene.lines.filter(isNamed).flatMap(({ from, to }) => [from, to])])
  return {
    box: (id: string) => !named.size || boxes.has(id),
    line: (line: SceneLine) => !named.size || isNamed(line) || (named.has(line.from) && named.has(line.to)),
    /** Ob der Fokus die Linie selbst nennt; sie ist dann die Aussage des Schritts. */
    named: isNamed
  }
}
