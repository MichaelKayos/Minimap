import { randomUUID } from 'node:crypto'
import type * as v from 'valibot'
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type { messageSchema, Thread } from '../../shared/agent-inbox/model'
import { relativePath } from '../../shared/workflow/paths'
import type { EnvironmentFiles } from '../ports/environment-files'
import { messageText, threadText } from './publication-document'
import { readMessage, readThread } from './markdown'

type Letter = v.InferOutput<typeof messageSchema>
type History = { thread: Thread; messages: Letter[] }
type Document = { name: string; text: string }
export const invalid = { reason: 'invalid' } as const
const outside = { reason: 'outside' } as const
const large = { reason: 'too-large' } as const
const maximum = 65536
const limit = 10 * 1024 * 1024

export function historyFolder(id: string) {
  return childEntry(childEntry(childEntry(ROOT_ENTRY, '.minimap'), 'chats'), id)
}

export function projectPath(path: string) {
  const entry = relativePath(path)
  if (!entry || entry.split('/').some((part) => ['.git', '.minimap'].includes(part.toLowerCase()))) return
  return entry
}

export async function folderSafe(files: EnvironmentFiles, root: AbsolutePath, path: EntryPath, create = false) {
  let parent = ROOT_ENTRY
  for (const part of path.split('/')) {
    const entry = childEntry(parent, part)
    if (!entry) return false
    const kind = await files.kind(root, entry, { follow: false })
    if (create && typeof kind !== 'string' && kind.reason === 'missing') await files.makeFolder(root, entry)
    if ((await files.kind(root, entry, { follow: false })) !== 'folder') return false
    parent = entry
  }
  return true
}

async function readDocument(files: EnvironmentFiles, root: AbsolutePath, folder: EntryPath, name: string) {
  const path = childEntry(folder, name)
  if (!path || !name.endsWith('.md')) return invalid
  const read = await files.readText(root, path, { maxBytes: maximum })
  if ('reason' in read) return read.reason === 'too-large' ? large : invalid
  return { name, text: read.text }
}

async function source(files: EnvironmentFiles, root: AbsolutePath, folder: EntryPath) {
  if (!(await folderSafe(files, root, folder))) return outside
  const entries = await files.list(root, folder)
  if (!Array.isArray(entries)) return invalid
  if (entries.length > 512) return large
  const documents: Document[] = []
  let bytes = 0
  for (const entry of entries) {
    if (entry.kind === 'folder' && entry.name === 'artifacts') continue
    if (entry.kind !== 'file') return outside
    const read = await readDocument(files, root, folder, entry.name)
    if ('reason' in read) return read
    bytes += Buffer.byteLength(read.text)
    if (bytes > limit) return large
    documents.push(read)
  }
  return { documents: documents.sort((a, b) => a.name.localeCompare(b.name)) }
}

function parse(documents: Document[]): History | undefined {
  const thread = readThread(documents.find((d) => d.name === 'thread.md')?.text ?? '')
  if ('reason' in thread) return
  const messages: Letter[] = []
  const ids = new Set<string>()
  for (const item of documents) {
    if (item.name === 'thread.md') continue
    const message = readMessage(item.text)
    if (
      'reason' in message ||
      message.threadId !== thread.id ||
      item.name !== message.id + '.md' ||
      ids.has(message.id)
    )
      return
    ids.add(message.id)
    messages.push(message)
  }
  if (messages.some((m) => m.replyTo && (!ids.has(m.replyTo) || m.replyTo === m.id))) return
  return { thread, messages: messages.sort((a, b) => a.createdAt.localeCompare(b.createdAt)) }
}

export async function readHistory(files: EnvironmentFiles, root: AbsolutePath, folder: EntryPath) {
  const input = await source(files, root, folder)
  if ('reason' in input) return input
  const history = parse(input.documents)
  return history ? { history, documents: input.documents } : invalid
}

function portable(threadId: string, m: Letter, ids?: Map<string, string>): Letter {
  const id = ids?.get(m.id) ?? m.id
  const inactive = ids !== undefined
  const kind = inactive && ['question', 'decision_request'].includes(m.kind) ? 'status' : m.kind
  return {
    id,
    threadId,
    schemaVersion: 2,
    createdAt: m.createdAt,
    from: m.from,
    to: m.to,
    kind: kind === 'handoff' ? 'message' : kind,
    references: [],
    body: m.body,
    expectsResponse: inactive ? false : m.expectsResponse,
    replyTo: m.replyTo ? (ids?.get(m.replyTo) ?? m.replyTo) : null,
    correlationId: ids ? (ids.get(m.correlationId) ?? id) : m.correlationId,
    ...(inactive ? {} : { question: m.question, priority: m.priority })
  }
}

// Neue IDs verhindern, dass importierte Nachrichten bereits bestehende Ansprüche erfüllen.
// Der Austausch überträgt keinen Ausführungskontext, keine Sitzung und keine Dateiverweise.
export function portableFolder({ thread, messages }: History, copy: boolean) {
  const threadId = copy ? randomUUID() : thread.id
  const ids = copy ? new Map(messages.map((m) => [m.id, randomUUID()])) : undefined
  const metadata = threadText({ ...thread, id: threadId, schemaVersion: 2, lifecycle: 'archived', references: [] })
  const documents: Document[] = [{ name: 'thread.md', text: metadata }]
  for (const letter of messages) {
    const safe = portable(threadId, letter, ids)
    documents.push({ name: safe.id + '.md', text: messageText(safe) })
  }
  return { documents, threadId }
}

export function plainHistory({ thread, messages }: History) {
  return (
    [
      '# ' + thread.title,
      thread.body,
      ...messages.map((m) => '## ' + m.createdAt + ' · ' + m.from + ' → ' + m.to.join(', ') + '\n\n' + m.body)
    ]
      .filter(Boolean)
      .join('\n\n') + '\n'
  )
}

type Work = { root: AbsolutePath; files: EnvironmentFiles; live: () => boolean }
export async function writeFolder(parts: Work, folder: EntryPath, documents: Document[]) {
  const { root, files, live } = parts
  if (documents.some((d) => Buffer.byteLength(d.text) > maximum) || !parse(documents)) return invalid
  if (!live() || (await files.makeFolder(root, folder)) !== 'created') return { reason: 'exists' } as const
  for (const item of documents) {
    const entry = childEntry(folder, item.name)
    if (!entry || !(await folderSafe(files, root, folder))) return outside
    const saved = await files.createExclusive(
      root,
      entry,
      item.text,
      async () => (await folderSafe(files, root, folder)) && live(),
      'atomic'
    )
    if ('reason' in saved) return { reason: 'failed' } as const
  }
}
