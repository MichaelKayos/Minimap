import * as v from 'valibot'

// Kein Thread, Cursor oder Dateipfad des Anbieters geht an den Renderer.
const key = v.pipe(v.string(), v.uuid())
const message = v.strictObject({
  kind: v.picklist(['user', 'assistant', 'tool', 'approval', 'failure', 'other']),
  text: v.pipe(v.string(), v.maxLength(32768))
})
const items = v.array(v.strictObject({ key, title: v.pipe(v.string(), v.maxLength(200)) }))
const next = v.optional(key)
export const historyQuery = v.variant('kind', [
  v.strictObject({ kind: v.literal('list'), archived: v.boolean() }),
  v.strictObject({ kind: v.literal('page'), key })
])
export const historyPage = v.variant('kind', [
  v.strictObject({ kind: v.literal('list'), items: v.pipe(items, v.maxLength(30)), next }),
  v.strictObject({ kind: v.literal('history'), items: v.pipe(v.array(message), v.maxLength(500)), next })
])
export type HistoryQuery = v.InferOutput<typeof historyQuery>
export type HistoryPage = v.InferOutput<typeof historyPage>
export type HistoryMessage = v.InferOutput<typeof message>
