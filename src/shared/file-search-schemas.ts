import { TEXT_SEARCH_FAILURES, TEXT_SEARCH_LIMITS } from './text-search'
import * as v from 'valibot'
import { entry, requestId } from './util/value-schemas'

export const fileSearchChunk = v.object({
  searchId: v.number(),
  files: v.array(v.string()),
  done: v.boolean(),
  truncated: v.boolean(),
  unreadable: v.number()
})

const textRange = v.object({ start: v.number(), end: v.number() })

export const textSearchChunk = v.object({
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

export const textSearchStart = v.object({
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

export const excerptInput = v.object({
  path: entry,
  line: v.optional(line),
  endLine: v.optional(line),
  heading: v.optional(v.pipe(v.string(), v.maxLength(4096)))
})

export const excerptOutput = v.variant('kind', [
  v.object({ kind: v.literal('text'), text: v.string() }),
  v.object({ kind: v.literal('folder'), names: v.array(v.string()) }),
  v.object({ kind: v.literal('missing') })
])

export const linksOutput = v.object({
  incoming: v.array(reference),
  outgoing: v.array(reference),
  truncated: v.boolean()
})

export const suggestionsOutput = v.object({
  documents: v.array(v.object({ path: v.string(), headings: v.array(v.string()) })),
  files: v.array(v.string()),
  truncated: v.boolean()
})
