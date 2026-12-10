/**
 * Zur Zeile springen (terminal/60): Eine Datei öffnet an einer Zeile, etwa aus
 * `src/foo.ts:42` im Terminal. Hier steht, wohin die Schreibmarke kommt und wie
 * weit die Vorschau dafür rollt; die Komponenten messen nur.
 */
import { lineCount } from './line-count'

/** Zeile und Spalte, ab 1, etwa aus `pfad:42:7` im Terminal. Ohne Spalte der Anfang der Zeile. */
export interface LineTarget {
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
