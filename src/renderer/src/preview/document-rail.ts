/**
 * Die Leiste neben einem Dokument mit Gliederung oder Anmerkungen (infrastructure/27, aus
 * `use-document-rail.ts` gezogen). Ist die Vorschau breit, steht sie fest daneben: von selbst bei
 * einem langen Dokument, sonst wie zuletzt umgeschaltet (`pinned`). Schmal liegt sie nur auf Wunsch
 * darüber (`overlay`). `review` wählt zwischen Gliederung und Anmerkungen. Reine Übergänge.
 */

export interface RailState {
  /** Anmerkungen statt Gliederung. */
  review: boolean
  /** Die Vorschau ist mindestens 900 Pixel breit. */
  wide: boolean
  /** Das Dokument hat mindestens drei Überschriften und zwei Bildschirmhöhen. */
  long: boolean
  /** Breit zuletzt umgeschaltet; ohne Wahl entscheidet die Länge. */
  pinned: boolean | undefined
  /** Schmal über dem Dokument geöffnet. */
  overlay: boolean
}

export const initialRail: RailState = { review: false, wide: false, long: false, pinned: undefined, overlay: false }

/**
 * Ob die Leiste offen ist: nur, solange die Vorschau das Dokument zeigt (`reading`) und es etwas
 * zu zeigen gibt (Anmerkungen oder Überschriften, `available`).
 */
export function railOpen(state: RailState, reading: boolean, available: boolean): boolean {
  return reading && (state.review || available) && (state.wide ? (state.pinned ?? state.long) : state.overlay)
}

/** Neu gemessen; breit werden schließt das Darüberliegen. */
export function measuredRail(state: RailState, wide: boolean, long: boolean): RailState {
  return { ...state, wide, long, overlay: wide ? false : state.overlay }
}

/**
 * Die Taste oder der Knopf: öffnet die Leiste mit Gliederung oder Anmerkungen (`showReviews`),
 * oder schließt sie, wenn sie schon offen mit derselben Wahl steht (`open`: `railOpen` davor).
 */
export function toggledRail(state: RailState, showReviews: boolean, open: boolean): RailState {
  const opening = !open || state.review !== showReviews
  const next = { ...state, review: showReviews }
  return state.wide ? { ...next, pinned: opening } : { ...next, overlay: opening }
}

/** Schließt die Leiste: breit bleibt sie zu, schmal liegt sie nicht mehr darüber. */
export function closedRail(state: RailState): RailState {
  return state.wide ? { ...state, pinned: false } : { ...state, overlay: false }
}
