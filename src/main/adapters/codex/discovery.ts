import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { containsPath } from '../../../shared/path-containment'
import { cwd, identifier, threadId } from '../../../shared/sessions/native-values'
import type { HistoryMessage, HistoryPage, HistoryQuery } from '../../../shared/sessions/provider-history'
import type { NativeReply } from '../../ports/native-agent-provider'
import type { Rpc } from './rpc'

const thread = v.object({ id: threadId, cwd, modelProvider: identifier, name: v.nullish(v.string()) })
const nextCursor = v.nullable(v.pipe(v.string(), v.nonEmpty(), v.maxLength(4096)))
const listResult = v.object({ data: v.pipe(v.array(thread), v.maxLength(30)), nextCursor })
const item = v.object({ type: identifier, text: v.optional(v.string()), content: v.optional(v.unknown()) })
const turn = v.object({
  id: identifier,
  items: v.array(item),
  error: v.nullish(v.unknown()),
  status: v.optional(v.string())
})
const turns = v.object({ data: v.pipe(v.array(turn), v.maxLength(10)), nextCursor })
const content = v.array(v.object({ type: identifier, text: v.optional(v.string()) }))
const invalid = { reason: 'invalid-result' } as const
const missing = { reason: 'missing' } as const
type Thread = v.InferOutput<typeof thread>
type Browse = Promise<NativeReply<HistoryPage>>
type Cursor = { cursor?: string; previous: Set<string>; seen: Set<string> }
type Page = Cursor & ({ kind: 'list'; archived: boolean } | { kind: 'history'; thread: Thread })

/** Nur Text und Werkzeugarten. Keine ausführbaren Befehle, Anmeldedaten oder Freigabeaktionen. */
function message(entry: v.InferOutput<typeof item>): HistoryMessage {
  const { type, text } = entry
  if (type === 'userMessage') {
    const parsed = v.safeParse(content, entry.content)
    const body = parsed.success
      ? parsed.output
          .filter((part) => part.type === 'text')
          .map((part) => part.text)
          .join('\n')
      : ''
    if (body) return { kind: 'user', text: body.slice(0, 32768) }
  }
  if (type === 'agentMessage' && text) return { kind: 'assistant', text: text.slice(0, 32768) }
  if (['commandExecution', 'fileChange', 'mcpToolCall', 'dynamicToolCall', 'webSearch'].includes(type))
    return { kind: 'tool', text: type }
  if (['permissionsRequestApproval', 'commandExecutionApproval', 'fileChangeApproval'].includes(type))
    return { kind: 'approval', text: '' }
  return { kind: 'other', text: '' }
}
function rows(data: v.InferOutput<typeof turns>['data'], seen: Set<string>) {
  const result: HistoryMessage[] = []
  for (const record of data) {
    if (seen.has(record.id)) continue
    seen.add(record.id)
    for (const entry of record.items) result.push(message(entry))
    if (record.error || record.status === 'failed') result.push({ kind: 'failure', text: '' })
  }
  return result
}
function initial(): Cursor {
  return { previous: new Set(), seen: new Set() }
}
function checkedPage<T extends { nextCursor: string | null }>(
  page: Cursor,
  schema: v.GenericSchema<unknown, T>,
  result: NativeReply<unknown>
) {
  if ('reason' in result) return result
  const parsed = v.safeParse(schema, result.value)
  if (!parsed.success) return invalid
  const { nextCursor } = parsed.output
  if (nextCursor && page.previous.has(nextCursor)) return invalid
  return { value: parsed.output, seen: new Set(page.seen) }
}
function usable(parent: string, entry: Thread, known: ReadonlySet<string>) {
  return (
    entry.modelProvider === 'openai_chatgpt_plan' && !known.has(entry.id) && containsPath(parent, entry.cwd, 'win32')
  )
}

/** Die Schlüssel gelten nur auf dieser Verbindung. Ein neuer Versuch nach einem
 * Lesefehler benutzt die letzte bestätigte Seite. Ein Profilwechsel verwirft alle Schlüssel. */
export function createDiscovery(parent: string, read: Rpc['inspect']) {
  const pages = new Map<string, Page>()
  function keep(page: Page) {
    const key = randomUUID()
    pages.set(key, page)
    if (pages.size > 1000) pages.delete(pages.keys().next().value ?? '')
    return key
  }
  function next(page: Page, cursor: string | null, seen: Set<string>) {
    if (!cursor) return undefined
    return keep({ ...page, seen, cursor, previous: new Set(page.previous).add(cursor) })
  }
  async function list(page: Extract<Page, { kind: 'list' }>, known: ReadonlySet<string>): Browse {
    const result = await read('thread/list', {
      limit: 30,
      archived: page.archived,
      cursor: page.cursor,
      useStateDbOnly: true,
      modelProviders: ['openai_chatgpt_plan']
    })
    const parsed = checkedPage(page, listResult, result)
    if ('reason' in parsed) return parsed
    const {
      value: { data, nextCursor },
      seen
    } = parsed
    const items = []
    for (const entry of data) {
      if (!usable(parent, entry, known) || seen.has(entry.id)) continue
      seen.add(entry.id)
      const key = keep({ kind: 'history', thread: entry, ...initial() })
      items.push({ key, title: entry.name?.slice(0, 200) ?? '' })
    }
    return { value: { kind: 'list', items, next: next(page, nextCursor, seen) } }
  }
  async function history(page: Extract<Page, { kind: 'history' }>, known: ReadonlySet<string>): Browse {
    const { id, cwd } = page.thread
    if (known.has(id)) return missing
    const result = await read('thread/read', { threadId: id, includeTurns: false })
    if ('reason' in result) return result
    const checked = v.safeParse(v.object({ thread }), result.value)
    if (!checked.success) return invalid
    const current = checked.output.thread
    if (current.id !== id || current.cwd !== cwd || !usable(parent, current, known)) return { reason: 'wrong-session' }
    const resultPage = await read('thread/turns/list', {
      threadId: id,
      limit: 10,
      cursor: page.cursor,
      sortDirection: 'asc'
    })
    const parsed = checkedPage(page, turns, resultPage)
    if ('reason' in parsed) return parsed
    const {
      value: { data, nextCursor },
      seen
    } = parsed
    const items = rows(data, seen)
    if (items.length > 500 || JSON.stringify(items).length > 1048576) return invalid
    return { value: { kind: 'history', items, next: next(page, nextCursor, seen) } }
  }
  return async (query: HistoryQuery, known: ReadonlySet<string>): Browse => {
    const page = query.kind === 'list' ? { ...initial(), ...query } : pages.get(query.key)
    if (!page) return missing
    if (page.previous.size >= 100) return { reason: 'unsupported' }
    return page.kind === 'list' ? list(page, known) : history(page, known)
  }
}
