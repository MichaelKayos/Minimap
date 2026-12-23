/**
 * Die lokale Prüfung der Stilauswahl im App-Rahmen (agent-driven-interactions/48, gestaltung-c4.md „Die lokale
 * Prüfung benennt ihre Grenzen“): feste Breiten und Zustände der Probe, Kontrast der Farbwelt und horizontaler
 * Überlauf der gezeigten Probe. Jedes Ergebnis trägt seinen Umfang als Daten (Paare, Zustand, Breite, Zahl der
 * gemessenen Elemente); was nicht gemessen wird, nennt der Katalog als Grenzen. Rein, ohne DOM: Die Maße liefert die
 * Komponente.
 */
import type { StyleLook } from '../../../shared/interactions/quick/style'
import { paletteContrast, type PairContrast } from '../../../shared/interactions/quick/style-rules'

/** Die Zustände der Beispieldaten: mit Daten, leer, lädt, Fehler, lange Texte. */
export const STYLE_STATES = ['ready', 'empty', 'loading', 'error', 'long'] as const
export type StyleState = (typeof STYLE_STATES)[number]

/** Die festen Breiten der Probe in Pixeln: schmal wie ein Telefon, breit wie eine halbe Arbeitsfläche. */
export const STYLE_WIDTHS = { wide: 640, narrow: 320 } as const
export type StyleWidth = keyof typeof STYLE_WIDTHS
export const STYLE_WIDTH_NAMES = ['wide', 'narrow'] as const satisfies readonly StyleWidth[]

/** Das Maß eines Elements der Probe. */
interface Measure {
  scrollWidth: number
  clientWidth: number
}

/** Ab so vielen Pixeln über der eigenen Breite gilt ein Element als übergelaufen (Rundung der Pixel). */
const OVERFLOW_TOLERANCE = 1

/** Wie viele Elemente breiter sind als ihre Fläche; ein Element ohne Breite (verborgen) zählt nicht. */
export const overflowingOf = (measures: readonly Measure[]): number =>
  measures.filter((each) => each.clientWidth > 0 && each.scrollWidth > each.clientWidth + OVERFLOW_TOLERANCE).length

/** Das Ergebnis einer Prüfung mit ihrem Umfang. */
export interface StyleCheck {
  state: StyleState
  width: StyleWidth
  contrast: PairContrast[]
  overflow: { width: number; checked: number; overflowing: number }
}

/** Prüft die gezeigte Probe: Kontrast der Farbwelt, Überlauf aus den Maßen ihrer Elemente (die Probe zuerst). */
export function styleCheckOf(
  look: StyleLook,
  view: { state: StyleState; width: StyleWidth },
  measures: readonly Measure[]
): StyleCheck {
  const checked = measures.filter((each) => each.clientWidth > 0)
  return {
    ...view,
    contrast: paletteContrast(look.palette),
    overflow: { width: measures[0]?.clientWidth ?? 0, checked: checked.length, overflowing: overflowingOf(measures) }
  }
}
