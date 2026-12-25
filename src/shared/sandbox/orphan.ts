/** Verwaiste Sandboxes (ADR 0048, Entscheidungen 11 und 14): was die Startseite über sie zeigt. */
import type { NotDeleted } from './deletion'
import type { KeepGap, KeepRefusal } from './keeping'

/** Eine Sandbox aus einem früheren Lauf, die das Aufräumen beim Start stehen ließ. */
export interface OrphanedSandbox {
  path: string
  name: string
  createdAt: number
  /** Warum ein Löschen scheiterte: „Nicht gelöscht“ mit dem Grund. Fehlt er, ist sie nur verwaist. */
  notDeleted?: NotDeleted['reason'] | undefined
}

/** `cancelled`: Der Nutzer schloss die Wahl des Orts. */
export type OrphanKeepReply =
  | { kept: true; path: string; gaps: KeepGap[] }
  | { cancelled: true }
  | { reason: KeepRefusal }
