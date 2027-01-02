/** Vertrag für den Bereich Suche. */
import type { FileSearchChunk } from '../explorer'
import type { TextSearchChunk } from '../text-search'
import { event, message, none, request, schemaOf } from './define'
import { filledEntry, requestId } from './values'
import {
  fileSearchChunk,
  textSearchChunk,
  textSearchStart,
  excerptInput,
  excerptOutput,
  linksOutput,
  suggestionsOutput
} from '../file-search-schemas'
export const search = {
  linkExcerpt: request('search.link-excerpt', {
    reads: true,
    in: excerptInput,
    out: excerptOutput
  }),
  markdownLinks: request('search.markdown-links', {
    reads: true,
    in: filledEntry,
    out: linksOutput
  }),
  markdownSuggestions: request('search.markdown-suggestions', {
    in: none,
    reads: true,
    out: suggestionsOutput
  }),
  /**
   * Liest alle Dateien der Umgebung. Sie kommen in Stücken über `files`, darum
   * vorher dort anmelden. Eine frühere Liste dieses Fensters endet.
   */
  start: message('search.start', { in: requestId, reads: true }),
  stop: message('search.stop', { in: none, reads: true }),
  files: event('search.files', schemaOf<FileSearchChunk>()(fileSearchChunk), { role: 'stream' }),
  /**
   * Durchsucht die Inhalte der Dateien der Umgebung (suche/06). Die Treffer
   * kommen in Stücken über `text`, darum vorher dort anmelden. Eine frühere
   * Textsuche dieses Fensters endet.
   */
  textStart: message('search.text-start', { in: textSearchStart, reads: true }),
  textStop: message('search.text-stop', { in: none, reads: true }),
  text: event('search.text', schemaOf<TextSearchChunk>()(textSearchChunk), { role: 'stream' })
}
