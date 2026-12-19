/**
 * Wann eine Prüfserie weitergeht und wann eine Entscheidung nur einzeln gilt (M15, Ticket 77; D52,
 * Clickdummy `rvAccepted`). Nur der ausdrücklich laufende Serienablauf springt zum nächsten Ticket.
 * Jede andere Entscheidung über ein Ticket der Serie nimmt es aus der Serie, ohne den Rest zu
 * berühren; wer gerade dieses Ticket sieht, kehrt zum Aufrufer zurück. Reine Logik ohne Vue.
 */

/** Wie die Rücknahme einer Überarbeitung lief (`Receipt['session']` in `stores/review-actions.ts`). */
type ReworkStart = 'none' | 'pending' | 'started' | 'unlinked' | 'failed' | 'statusFailed'

interface Settled {
  /** Das Ticket steht vorn in der Serie. */
  head: boolean
  /** Der Serienablauf läuft ausdrücklich (gestartet, fortgesetzt oder weitergesprungen). */
  running: boolean
  /** Die Prüfseite zeigt dieses Ticket. */
  viewing: boolean
  /** Die Quittung der Entscheidung; fehlt sie, hat jemand anderes das Ticket aus der Prüfliste genommen. */
  receipt?: { session: ReworkStart; handedOff: boolean; quick?: boolean | undefined } | undefined
}

/** `advance`: weiter zum nächsten Ticket; `drop`: nur aus der Serie nehmen, `leave` kehrt zum Aufrufer zurück. */
type SeriesStep = { kind: 'advance' } | { kind: 'drop'; leave: boolean }

/** Was eine abgeschlossene Entscheidung oder ein fremder Abschluss für die Serie bedeutet. */
export function settleInSeries({ head, running, viewing, receipt }: Settled): SeriesStep {
  if (head && running) return { kind: 'advance' }
  return { kind: 'drop', leave: viewing && !!receipt && settledQuietly(receipt) }
}

/**
 * Ob die Quittung nichts mehr verlangt: Ein gescheiterter Start der Nacharbeit, eine nicht
 * übergebene Notiz und das Rückgängigmachen einer Schnellabnahme bleiben auf der Prüfseite sichtbar.
 */
function settledQuietly(receipt: NonNullable<Settled['receipt']>): boolean {
  const failed = receipt.session === 'failed' || receipt.session === 'statusFailed'
  return !failed && receipt.handedOff && !receipt.quick
}

/**
 * Was nach dem Herausnehmen bleibt: die übrige Serie, nur noch ihre Bilanz oder nichts. Eine Serie
 * ohne offenes Ticket ist nie fortsetzbar.
 */
export function seriesRemainder(open: number, outcomes: number): 'series' | 'result' | 'none' {
  if (open) return 'series'
  return outcomes ? 'result' : 'none'
}

/**
 * Ob die Serie nach einem Wechsel des Hauptbereichs noch läuft: nur auf der Prüfseite ihres vorderen
 * Tickets. Wer woanders hingeht, hält sie an; erst „Fortsetzen“ lässt sie wieder laufen, ein
 * Einzelaufruf desselben Tickets nicht.
 */
export function stillRunning(
  running: boolean,
  head: string | undefined,
  view: { kind: string; path?: string | null }
): boolean {
  return running && !!head && view.kind === 'review' && view.path === head
}

interface GuideResume {
  /** Die Pause der Führung hielt eine laufende Serie an. */
  held: boolean
  head: string | undefined
  /** Die Führung, die gerade läuft (`guide.requested`); leer nach „Verlassen“. */
  requested: string
  view: { kind: string; path?: string | null }
}

/**
 * Ob das Fortsetzen der Führung die Serie wieder laufen lässt (D52, wie PR #68): nur, wenn ihre Pause
 * eine laufende Serie anhielt und die Führung auf der Prüfseite des vorderen Tickets weitergeht.
 * Verlassen der Führung, ein Einzelaufruf oder ein anderes Ticket lassen sie angehalten.
 */
export function resumedByGuide({ held, head, requested, view }: GuideResume): boolean {
  return held && !!head && requested === head && view.kind === 'review' && view.path === head
}
