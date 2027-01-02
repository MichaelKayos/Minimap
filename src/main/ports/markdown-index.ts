/** Linkvorschläge und Verweise einer Umgebung, je Aufrufer aus demselben Markdown-Index (dateien/96). */
import type { EntryPath } from '../../shared/brands'
import type { OutputOf } from '../../shared/contract/define'
import type { search } from '../../shared/contract/search'

export interface MarkdownIndex {
  suggestions(): Promise<OutputOf<typeof search.markdownSuggestions>>
  links(path: EntryPath): Promise<OutputOf<typeof search.markdownLinks>>
}
