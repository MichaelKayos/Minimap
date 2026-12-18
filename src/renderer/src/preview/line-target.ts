/**
 * Zur Zeile springen (terminal/60): Eine Datei öffnet an einer Zeile, etwa aus
 * `src/foo.ts:42` im Terminal. Hier steht, wohin die Schreibmarke kommt und wie
 * weit die Vorschau dafür rollt; die Komponenten messen nur.
 */
import { lineCount } from './line-count'

/** Zeile und Spalte, ab 1, etwa aus `pfad:42:7` im Terminal. Ohne Spalte der Anfang der Zeile. */
export interface LineTarget {
  /** Originalauswahl aus der Vorschau, UTF-16, Ende exklusiv. */
  offsets?: { start: number; end: number }
  endLine?: number
  heading?: string
  background?: boolean
  /** Ein Link innerhalb derselben Datei zählt erst, wenn die Überschrift gefunden ist. */
  withinDocument?: boolean
  line: number
  column?: number | undefined
}

/**
 * Höhe einer Zeile und Polster des Editors in Pixeln. `FilePreviewCode.vue`
 * setzt sie als CSS-Variablen, damit Rechnung und Darstellung gleich bleiben.
 */
export const CODE_LINE_HEIGHT = 22
export const CODE_PADDING_TOP = 12
export const CODE_PADDING_LEFT = 16

/** Wo die Schreibmarke landet: der Abstand im Text, die Zeile (ab 1) und die Spalte (ab 1). */
interface Placement {
  offset: number
  line: number
  column: number
}

const clamp = (value: number, low: number, high: number): number => Math.min(Math.max(value, low), high)

/**
 * Die Stelle im Text: Eine Zeile hinter dem Ende ist die letzte, eine Spalte
 * hinter dem Ende der Zeile ihr Ende. So landet die Marke nie in der nächsten Zeile.
 */
export function placementOf(text: string, target: LineTarget): Placement {
  const line = clamp(Math.trunc(target.line) || 1, 1, Math.max(1, lineCount(text)))
  let start = 0
  for (let at = 1; at < line; at++) start = text.indexOf('\n', start) + 1
  const end = text.indexOf('\n', start)
  const length = (end === -1 ? text.length : end) - start
  const column = clamp(Math.trunc(target.column ?? 1) || 1, 1, length + 1)
  return { offset: start + column - 1, line, column }
}

/** Die Oberkante der Zeile im Textfeld, in Pixeln. */
export const lineTop = (line: number): number => CODE_PADDING_TOP + (line - 1) * CODE_LINE_HEIGHT

/** Die Position der Schreibmarke im Textfeld, bei einer Zeichenbreite `charWidth`. */
export const caretLeft = (column: number, charWidth: number): number => CODE_PADDING_LEFT + (column - 1) * charWidth

/** Der sichtbare Ausschnitt, der rollt. `covered`: links davon verdeckt etwas (die Zeilennummern). */
interface Viewport {
  width: number
  height: number
  scrollLeft: number
  covered: number
}

/**
 * Wohin die Vorschau rollt, damit die Zeile im oberen Drittel steht (bei einem
 * Viertel der Höhe). `left` ist die Marke im Inhalt; ohne Spalte (`undefined`)
 * geht es nach links an den Anfang, sonst nur so weit, dass die Marke zu sehen ist.
 */
export function scrollFor(top: number, left: number | undefined, viewport: Viewport): { top: number; left: number } {
  const scrollTop = Math.max(0, Math.round(top - viewport.height / 4))
  if (left === undefined) return { top: scrollTop, left: 0 }
  const visible = left >= viewport.scrollLeft + viewport.covered && left <= viewport.scrollLeft + viewport.width - 1
  const free = Math.max(0, viewport.width - viewport.covered)
  const scrollLeft = visible ? viewport.scrollLeft : Math.max(0, Math.round(left - viewport.covered - free / 3))
  return { top: scrollTop, left: scrollLeft }
}

/** Wo die Schreibmarke im Textfeld steht (`FilePreviewCode.vue`): oben die Zeile, links die Spalte, ohne Spalte `undefined`. */
export interface CaretSpot {
  top: number
  left: number | undefined
}

/** Rollt die Vorschau so, dass die Marke im oberen Drittel steht; gemessen wird hier, gerechnet in `jumpScroll`. */
export function scrollToCaret(spot: CaretSpot, area: HTMLElement | null | undefined, view: HTMLElement | null): void {
  const field = area?.getBoundingClientRect()
  if (!field || !view) return
  const frame = view.getBoundingClientRect()
  const scroll = jumpScroll(spot, field, {
    top: frame.top,
    left: frame.left,
    scrollTop: view.scrollTop,
    scrollLeft: view.scrollLeft,
    width: view.clientWidth,
    height: view.clientHeight
  })
  view.scrollTop = scroll.top
  view.scrollLeft = scroll.left
}

/** Die linke obere Ecke im Fenster, wie `getBoundingClientRect` sie misst. */
interface Corner {
  top: number
  left: number
}

/** Was die Vorschau von ihrem rollenden Ausschnitt misst. */
interface ScrollerMetrics extends Corner {
  scrollTop: number
  scrollLeft: number
  width: number
  height: number
}

/**
 * Wohin die Vorschau rollt, damit die Marke `spot` im Textfeld (Ecke `field`)
 * im oberen Drittel des Ausschnitts steht. Links vom Textfeld stehen die
 * Zeilennummern und bleiben beim Rollen stehen: Sie verdecken diesen Teil.
 */
export function jumpScroll(spot: CaretSpot, field: Corner, scroller: ScrollerMetrics): { top: number; left: number } {
  const top = field.top - scroller.top + scroller.scrollTop
  const left = field.left - scroller.left + scroller.scrollLeft
  return scrollFor(top + spot.top, spot.left === undefined ? undefined : left + spot.left, {
    width: scroller.width,
    height: scroller.height,
    scrollLeft: scroller.scrollLeft,
    covered: left
  })
}

/** Wie die Datei sich gerade zeigt (`fileViewOf`), soweit ein Sprung sie umschaltet. */
interface JumpView {
  isMarkdown: boolean
  isHtml: boolean
  asMarkdown: boolean
  markdownSource: boolean
  /** Große Dokumente haben eine eigene, abschnittsweise Navigation. */
  paged: unknown
}

/**
 * Was ein Sprung an der Ansicht umschaltet (infrastructure/27, aus `use-preview-jump.ts`): Eine
 * Überschrift zeigt Markdown gelesen, eine Zeile Markdown als Quelltext und HTML als Code; große
 * Dokumente nicht. Wechselt ein Link in derselben Datei dafür in den Quelltext, zählt er im
 * Verlauf (`remember`). Hat ein Ziel beides, gilt die Zeile.
 */
export function jumpViewChange(
  target: LineTarget,
  view: JumpView
): { mode?: 'read' | 'source'; showSource?: true; remember: boolean } {
  const reading = !!target.heading && view.isMarkdown && !view.asMarkdown
  const heading = reading ? { mode: 'read' as const } : {}
  if (target.endLine === undefined || view.paged) return { ...heading, remember: false }
  // Erst gelesen, zeigt Markdown keinen Quelltext mehr.
  const toSource = view.isMarkdown && (reading || !view.markdownSource)
  return {
    ...(toSource ? { mode: 'source' as const } : heading),
    ...(view.isHtml ? { showSource: true as const } : {}),
    remember: toSource && !!target.withinDocument
  }
}

/** Ist der Sprung dran? Er gilt dieser Datei (`path`), sobald ihre Vorschau steht. */
export function jumpDue<Jump extends { path: string }>(
  target: Jump | undefined,
  path: string,
  previewShown: boolean
): target is Jump {
  return target?.path === path && previewShown
}

/**
 * Nach dem Umschalten: Eine Überschrift wartet auf das gerenderte Markdown (`pending`), ein neuer
 * Sprung (`current`) ersetzt diesen.
 */
export function jumpStillDue(
  target: LineTarget,
  current: LineTarget | undefined,
  view: { asMarkdown: boolean; pending: boolean }
): boolean {
  if (target.heading && view.asMarkdown && view.pending) return false
  return current === target
}
