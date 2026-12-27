/** Verläufe aus Transkripten, wie die Fernsteuerung sie liest. */
import type { RemoteSources } from './sources'

type ReadHistory = RemoteSources['list']['sessionHistory']

/**
 * Liest einmal neu, wenn die Datei beim Lesen wuchs: Eine Session, die gerade arbeitet, schreibt oft. Aus jedem anderen
 * Grund bleibt es bei einem Versuch, denn ein zweiter fände dasselbe.
 */
export const steadyHistory =
  (read: ReadHistory): ReadHistory =>
  async (...args) => {
    const first = await read(...args)
    return 'reason' in first && first.reason === 'changed' ? read(...args) : first
  }
