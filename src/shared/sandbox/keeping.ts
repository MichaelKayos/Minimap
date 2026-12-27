/** Das Behalten einer Sandbox (ADR 0048): die Gründe, aus denen sie bleibt, wo und was sie ist. */
import type { AbsolutePath } from '../brands'
import type { Refused } from '../file-problem'

/**
 * Bei jedem Grund liegt die Sandbox vollständig an ihrem Ort und ist weiter eine.
 * `not-sandbox`, `outside-root`, `foreign-writer`: wie beim Löschen.
 * `running`: Eine eigene Session, Shell oder ein Fenster ist dort offen, und beenden sollte Minimap sie nicht.
 * `busy`: Ein Programm hält den Ordner, Eigenes endete nicht, oder Minimap löscht oder verschiebt sie gerade.
 * `exists`: Am Ort liegt schon ein Ordner dieses Namens oder einer für ihre Worktrees.
 * `invalid-place`: Der Ort liegt in der Sandbox, ihren Worktrees oder im Sandbox-Ordner, oder er ist kein Ordner.
 * `denied`: Dort darf Minimap nicht schreiben. `aborted`: Der Aufrufer brach ab.
 */
export const KEEP_REFUSALS = [
  'not-sandbox',
  'outside-root',
  'foreign-writer',
  'running',
  'busy',
  'exists',
  'invalid-place',
  'no-space',
  'denied',
  'aborted',
  'failed'
] as const

export type KeepRefusal = (typeof KEEP_REFUSALS)[number]

/**
 * Was nach dem Umzug nicht gelang. Der Ordner gilt trotzdem als behalten.
 * `recents`: Er fehlt in „Zuletzt geöffnet“. `links`: Git findet seine Worktrees nicht.
 * `marker`: Die Markierung liegt noch darin; außerhalb des Sandbox-Ordners bedeutet sie nichts.
 * `data`: Von Minimaps Daten zum alten Pfad ist etwas übrig.
 * `source`: Die alte Kopie liegt noch als `.loeschen-<Kennung>` im Sandbox-Ordner; das räumt `finishRemainders` weg,
 * außer jemand schrieb zuletzt noch hinein: Dann bleibt sie liegen.
 * `worktrees`: Die Worktrees liegen noch am alten Ort.
 */
export const KEEP_GAPS = ['recents', 'links', 'marker', 'data', 'source', 'worktrees'] as const

export type KeepGap = (typeof KEEP_GAPS)[number]

/** `path`: der neue Ordner, ein gewöhnlicher. */
export type KeepResult = { kept: true; path: AbsolutePath; gaps: readonly KeepGap[] } | Refused<KeepRefusal>
