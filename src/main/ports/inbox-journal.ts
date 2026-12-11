import type { AbsolutePath } from '../../shared/brands'

export type JournalRefusal = { reason: 'unavailable' | 'damaged' }

/** Eine Zeile mit abschließendem Zeilenumbruch ist eine vollständig geschriebene Änderung. */
export interface InboxJournal {
  readonly lines: Iterable<string>
  append(line: string): Promise<{ ok: true } | JournalRefusal>
  close(): Promise<void>
}

export type OpenInboxJournal = ((root: AbsolutePath) => Promise<InboxJournal | JournalRefusal>) & {
  /** Vollständige Zeilen aus allen inzwischen geschriebenen Journalen, ohne etwas zu reparieren. */
  inspect?(): AsyncIterable<string>
}
