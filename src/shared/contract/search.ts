/** Vertrag für den Bereich Suche. */
import type { FileSearchChunk } from '../explorer'
import { TEXT_SEARCH_FAILURES, TEXT_SEARCH_LIMITS, type TextSearchChunk } from '../text-search'
import * as v from 'valibot'
import { event, message, none, request, schemaOf } from './define'
import { entry, filledEntry, requestId } from './values'

const fileSearchChunk = schemaOf<FileSearchChunk>()(
  v.object({
    searchId: v.number(),
    files: v.array(v.string()),
    done: v.boolean(),
    truncated: v.boolean(),
    unreadable: v.number()
  })
)

const textRange = v.object({ start: v.number(), end: v.number() })

const textSearchChunk = schemaOf<TextSearchChunk>()(
  v.object({
    searchId: v.number(),
    matches: v.array(
      v.object({
        path: v.string(),
        line: v.number(),
        column: v.number(),
        text: v.string(),
        ranges: v.array(textRange)
      })
    ),
    done: v.boolean(),
    truncated: v.boolean(),
    failure: v.optional(v.picklist(TEXT_SEARCH_FAILURES))
  })
)

const textSearchStart = v.object({
  searchId: requestId,
  query: v.pipe(v.string(), v.minLength(1), v.maxLength(TEXT_SEARCH_LIMITS.queryLength))
})

const line = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const reference = v.object({
  source: v.string(),
  target: v.string(),
  context: v.string(),
  kind: v.picklist(['wiki', 'link']),
  line
})
export const search = {
  linkExcerpt: request('search.link-excerpt', {
    reads: true,
    in: v.object({
      path: entry,
      line: v.optional(line),
      endLine: v.optional(line),
      heading: v.optional(v.pipe(v.string(), v.maxLength(4096)))
    }),
    out: v.variant('kind', [
      v.object({ kind: v.literal('text'), text: v.string() }),
      v.object({ kind: v.literal('folder'), names: v.array(v.string()) }),
      v.object({ kind: v.literal('missing') })
    ])
  }),
  markdownLinks: request('search.markdown-links', {
    reads: true,
    in: filledEntry,
    out: v.object({ incoming: v.array(reference), outgoing: v.array(reference), truncated: v.boolean() })
  }),
  markdownSuggestions: request('search.markdown-suggestions', {
    in: none,
    reads: true,
    out: v.object({
      documents: v.array(v.object({ path: v.string(), headings: v.array(v.string()) })),
      files: v.array(v.string()),
      truncated: v.boolean()
    })
  }),
  markdownPaths: request('search.markdown-paths', {
    in: none,
    reads: true,
    out: v.object({ paths: v.array(v.string()), truncated: v.boolean() })
  }),
  /**
   * Liest alle Dateien der Umgebung. Sie kommen in Stücken über `files`, darum
   * vorher dort anmelden. Eine frühere Liste dieses Fensters endet.
   */
  start: message('search.start', { in: requestId, reads: true }),
  stop: message('search.stop', { in: none, reads: true }),
  files: event('search.files', fileSearchChunk, { role: 'stream' }),
  /**
   * Durchsucht die Inhalte der Dateien der Umgebung (suche/06). Die Treffer
   * kommen in Stücken über `text`, darum vorher dort anmelden. Eine frühere
   * Textsuche dieses Fensters endet.
   */
  textStart: message('search.text-start', { in: textSearchStart, reads: true }),
  textStop: message('search.text-stop', { in: none, reads: true }),
  text: event('search.text', textSearchChunk, { role: 'stream' })
}
