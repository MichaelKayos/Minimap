/** Dateien einer Umgebung, wie der Aufrufer sie lesen darf (dateien/93). Der Markdown-Index bleibt ein geteilter Dienst. */
import type * as v from 'valibot'
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { OutputOf } from '../../shared/contract/define'
import type { explorer } from '../../shared/contract/explorer'
import type { preview } from '../../shared/contract/preview'
import type { search } from '../../shared/contract/search'
import type { PathCaller } from './data-folder'

export type FileReading = (root: AbsolutePath, caller: PathCaller) => FileReaderView

export interface FileReaderView {
  /** Auch Fragen ohne direkten Lesezugriff (Index, Prüfnotizen) müssen das Ziel prüfen. */
  refusal(path: EntryPath, content: boolean): Promise<'outside-scope' | 'credential-file' | undefined>
  linkTarget(path: EntryPath): Promise<OutputOf<typeof explorer.linkTarget>>
  existingFiles(paths: EntryPath[]): Promise<OutputOf<typeof explorer.existingFiles>>
  reviewSource(input: v.InferOutput<typeof preview.reviewSource.input>): Promise<string | null>
  markdownCurrent(input: v.InferOutput<typeof preview.markdownCurrent.input>): Promise<boolean>
  externalImage(
    input: v.InferOutput<typeof preview.externalImage.input>
  ): Promise<OutputOf<typeof preview.externalImage> | { reason: 'human-only' }>
  documentImage(path: EntryPath): Promise<OutputOf<typeof preview.documentImage>>
  reviewNotes(path: EntryPath): Promise<OutputOf<typeof preview.reviewNotes>>
  linkExcerpt(input: v.InferOutput<typeof search.linkExcerpt.input>): Promise<OutputOf<typeof search.linkExcerpt>>
}
