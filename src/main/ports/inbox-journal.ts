import type { AbsolutePath } from '../../shared/brands'

export type JournalRefusal = { reason: 'unavailable' | 'damaged' }

/** Eine Zeile mit abschließendem Zeilenumbruch ist eine vollständig geschriebene Änderung. */
export interface InboxJournal {
  readonly lines: Iterable<string>
  backup?(token: string, documents: readonly { entry: string; text: string }[], digest: string): Promise<boolean>
  append(line: string, digest?: string): Promise<{ ok: true } | JournalRefusal>
  close(): Promise<void>
}

/**
 * `busy`: Das Journal der Zustellung ist nur gerade nicht zu öffnen, etwa während eines Commits; bald erneut versuchen.
 * Jeder andere Grund bleibt bis zum Neustart (AGENT-35).
 */
export type OpenDeliveryJournal = (root: AbsolutePath) => Promise<InboxJournal | JournalRefusal | { reason: 'busy' }>

export type OpenInboxJournal = ((root: AbsolutePath) => Promise<InboxJournal | JournalRefusal>) & {
  /** Vollständige Zeilen aus allen inzwischen geschriebenen Journalen, ohne etwas zu reparieren. */
  inspect?(): AsyncIterable<string>
}
