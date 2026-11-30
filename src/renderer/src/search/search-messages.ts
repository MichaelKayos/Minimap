import type { FileListChunk } from '../../../shared/explorer'
import type { FileHitResult } from './file-index'

/** Was die Oberfläche an den Arbeits-Thread der Suche schickt. */
export type SearchRequest =
  | ({ kind: 'files' } & FileListChunk)
  | { kind: 'query'; input: string }

/** Der Stand der Suche. */
export interface SearchState extends FileHitResult, Omit<FileListChunk, 'files'> {
  /** Zu dieser Eingabe gehören die Treffer. */
  input: string
}
