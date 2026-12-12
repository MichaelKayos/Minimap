import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { parseDocument, stringify } from 'yaml'
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type {
  ChangeChat,
  ChatWriteResult,
  IgnoreChatResult,
  NewChatInput,
  SendChatMessage
} from '../../shared/agent-inbox/chat-writes'
import { inboxIdSchema, messageSchema, threadSchema, type Thread } from '../../shared/agent-inbox/model'
import { splitHead } from '../../shared/frontmatter'
import type { EnvironmentFiles, ReadTextResult } from '../ports/environment-files'
import { readMessage, readThread } from './markdown'
import { completeHandoff } from './handoff'

type Files = Pick<
  EnvironmentFiles,
  'kind' | 'makeFolder' | 'readText' | 'update' | 'createExclusive' | 'remove' | 'checkReference'
>
type Message = v.InferOutput<typeof messageSchema>
type LoadedThread = { path: EntryPath; thread: Thread; text: string; version: string }
const metadata = childEntry(ROOT_ENTRY, '.minimap')
const chats = childEntry(metadata, 'chats')
const ignoreFile = childEntry(ROOT_ENTRY, '.gitignore')
const owner = 'human:owner'
const outside = { reason: 'outside' } as const
const maxBytes = 65_536

function markdown(fields: object, body: string): string {
  return `---\n${stringify({ schema_version: 1, ...fields }, { aliasDuplicateObjects: false })}---\n${body.trimEnd()}\n`
}

function threadText(thread: Thread): string {
  const { createdAt, createdBy, body, ...fields } = thread
  return markdown({ ...fields, created_at: createdAt, created_by: createdBy }, body)
}

function messageText(message: Message): string {
  return markdown(
    {
      id: message.id,
      thread_id: message.threadId,
      created_at: message.createdAt,
      from: message.from,
      to: message.to,
      kind: message.kind,
      reply_to: message.replyTo,
      correlation_id: message.correlationId,
      expects_response: message.expectsResponse,
      ...(message.round ? { round: true } : {}),
      ...(message.question ? { question: message.question } : {}),
      ...(message.questionAction ? { question_action: message.questionAction } : {}),
      references: message.references,
      ...(message.sessionId ? { session_id: message.sessionId } : {})
    },
    message.body
  )
}

function folderFor(threadId: string): EntryPath | undefined {
  return v.is(inboxIdSchema, threadId) ? childEntry(chats, threadId) : undefined
}

async function safeFolders(files: Files, root: AbsolutePath, folder: EntryPath): Promise<boolean> {
  for (const dir of [metadata, chats, folder]) {
    if ((await files.kind(root, dir, { follow: false })) !== 'folder') return false
  }
  return true
}

async function safeReferences(files: Files, root: AbsolutePath, references: Thread['references']): Promise<boolean> {
  const checks = await Promise.all(references.map((ref) => ref.kind === 'epic' || files.checkReference(root, ref.path)))
  return checks.every(Boolean)
}

function validMessage(message: Message): boolean {
  return v.is(messageSchema, message) && (message.kind !== 'handoff' || completeHandoff(message))
}

function fits(text: string): boolean {
  return Buffer.byteLength(text, 'utf8') <= maxBytes && !text.includes('\0')
}

function localMessage(id: string, threadId: string, input: NewChatInput | SendChatMessage): Message {
  return {
    id,
    threadId,
    createdAt: new Date().toISOString(),
    from: owner,
    to: input.to,
    kind: input.kind,
    expectsResponse: input.expectsResponse,
    round: input.round,
    references: input.references,
    correlationId: id,
    replyTo: null,
    body: input.body
  }
}

function recipientsAllowed(message: Message, thread: Thread): boolean {
  const personalDismissal =
    message.from === owner &&
    message.kind === 'status' &&
    message.questionAction === 'dismiss' &&
    !message.expectsResponse
  return (
    thread.participants.includes(message.from) &&
    message.to.every((entry) => (entry !== message.from || personalDismissal) && thread.participants.includes(entry))
  )
}

async function loadThread(
  files: Files,
  root: AbsolutePath,
  folder: EntryPath,
  id: string
): Promise<LoadedThread | Extract<ChatWriteResult, { reason: string }>> {
  if (!(await safeFolders(files, root, folder))) return outside
  const path = childEntry(folder, 'thread.md')
  if ((await files.kind(root, path, { follow: false })) !== 'file') return outside
  const current = await files.readText(root, path, { maxBytes })
  if ('reason' in current) return current
  const thread = readThread(current.text)
  if ('reason' in thread || thread.id !== id) return { reason: 'invalid-fields' } as const
  return { path, thread, ...current }
}

async function putMessage(
  files: Files,
  root: AbsolutePath,
  folder: EntryPath,
  message: Message,
  live?: () => Promise<boolean>
): Promise<ChatWriteResult> {
  const path = childEntry(folder, `${message.id}.md`)
  const text = messageText(message)
  if (!path || !fits(text)) return { reason: 'too-large' }
  const written = live
    ? await files.createExclusive(root, path, text, live)
    : await files.update(root, path, () => text, { expect: 'absent' })
  if ('reason' in written) return written
  return { ok: true, id: message.id }
}

async function publishMessage(
  files: Files,
  root: AbsolutePath,
  message: Message,
  live?: () => Promise<boolean>
): Promise<ChatWriteResult> {
  if (!validMessage(message)) return { reason: 'invalid-fields' }
  const folder = folderFor(message.threadId)
  if (!folder) return { reason: 'invalid-fields' }
  const current = await loadThread(files, root, folder, message.threadId)
  if ('reason' in current) return current
  const refused = await publicationProblem(files, root, folder, message, current.thread)
  if (refused) return refused
  return putMessageOnce(files, root, folder, message, live)
}

async function publicationProblem(
  files: Files,
  root: AbsolutePath,
  folder: EntryPath,
  message: Message,
  thread: Thread
) {
  if (thread.lifecycle === 'archived') return { reason: 'archived' } as const
  if (!recipientsAllowed(message, thread)) return { reason: 'invalid-recipients' } as const
  if (!(await safeReferences(files, root, message.references))) return { reason: 'unsafe-reference' } as const
  if (message.replyTo && !(await hasReply(files, root, folder, message))) return { reason: 'invalid-fields' } as const
}

async function putMessageOnce(
  files: Files,
  root: AbsolutePath,
  folder: EntryPath,
  message: Message,
  live?: () => Promise<boolean>
): Promise<ChatWriteResult> {
  const result = await putMessage(files, root, folder, message, live)
  if (!('reason' in result) || result.reason !== 'exists') return result
  const path = childEntry(folder, `${message.id}.md`)
  if (!path || (await files.kind(root, path, { follow: false })) !== 'file') return result
  const saved = await files.readText(root, path, { maxBytes })
  if ('reason' in saved) return saved
  const parsed = readMessage(saved.text)
  return !('reason' in parsed) && messageText(parsed) === messageText(message) ? { ok: true, id: message.id } : result
}

async function hasReply(files: Files, root: AbsolutePath, folder: EntryPath, message: Message): Promise<boolean> {
  const path = childEntry(folder, `${message.replyTo}.md`)
  if (!path || message.replyTo === message.id || (await files.kind(root, path, { follow: false })) !== 'file')
    return false
  const saved = await files.readText(root, path, { maxBytes })
  if ('reason' in saved) return false
  const parsed = readMessage(saved.text)
  return !('reason' in parsed) && parsed.id === message.replyTo && parsed.threadId === message.threadId
}

async function ensureChatDirectory(
  files: Files,
  root: AbsolutePath
): Promise<undefined | { reason: 'outside' | 'failed' }> {
  for (const dir of [metadata, chats]) {
    const created = await files.makeFolder(root, dir)
    if (typeof created !== 'string') return { reason: 'failed' }
    if ((await files.kind(root, dir, { follow: false })) !== 'folder') return outside
  }
}

function localThread(input: NewChatInput, message: Message): Thread {
  const title = input.title?.trim() || (input.body.trim().split('\n')[0] ?? '').trim().slice(0, 1000)
  return {
    id: message.threadId,
    title,
    createdAt: message.createdAt,
    createdBy: owner,
    participants: [owner, ...message.to],
    mode: input.mode,
    lifecycle: 'open',
    references: message.references,
    body: ''
  }
}

async function createChat(files: Files, root: AbsolutePath, input: NewChatInput): Promise<ChatWriteResult> {
  const id = randomUUID()
  const message = localMessage(randomUUID(), id, input)
  const thread = localThread(input, message)
  const folder = folderFor(id)
  if (!folder || !v.is(threadSchema, thread) || !validMessage(message)) return { reason: 'invalid-fields' }
  if (!(await safeReferences(files, root, thread.references))) return { reason: 'unsafe-reference' }
  const unavailable = await ensureChatDirectory(files, root)
  if (unavailable) return unavailable
  const text = threadText(thread)
  if (!fits(text) || !fits(messageText(message))) return { reason: 'too-large' }
  return publishNewChat(files, root, folder, message, text)
}

async function publishNewChat(
  files: Files,
  root: AbsolutePath,
  folder: EntryPath,
  message: Message,
  text: string
): Promise<ChatWriteResult> {
  const made = await files.makeFolder(root, folder)
  if (made !== 'created') return typeof made === 'string' ? { reason: made } : made
  const result = await putMessage(files, root, folder, message)
  if ('reason' in result) return result
  // Erst die atomar geschriebene Metadatei macht den vollständigen Chat sichtbar.
  const written = await files.update(root, childEntry(folder, 'thread.md'), () => text, { expect: 'absent' })
  return 'reason' in written ? written : { ok: true, id: message.threadId }
}

async function changeChat(
  files: Files,
  root: AbsolutePath,
  { threadId, change }: ChangeChat
): Promise<ChatWriteResult> {
  const folder = folderFor(threadId)
  if (!folder) return { reason: 'invalid-fields' }
  const current = await loadThread(files, root, folder, threadId)
  if ('reason' in current) return current
  if (change.kind !== 'delete') return updateThreadMetadata(files, root, current, change)
  if (current.thread.lifecycle !== 'archived') return { reason: 'not-archived' }
  const result = await files.remove(root, folder, { recursive: true })
  return typeof result === 'string' ? { ok: true, id: threadId } : result
}

async function updateThreadMetadata(
  files: Files,
  root: AbsolutePath,
  current: LoadedThread,
  change: Exclude<ChangeChat['change'], { kind: 'delete' }>
): Promise<ChatWriteResult> {
  const head = splitHead(current.text)
  if (!head) return { reason: 'invalid-fields' }
  const field = change.kind === 'rename' ? 'title' : 'lifecycle'
  const value = change.kind === 'rename' ? change.title : change.kind === 'archive' ? 'archived' : 'open'
  const document = parseDocument(head.yaml)
  document.set(field, value)
  const text = `---\n${String(document)}---\n${head.body}`
  if (!fits(text)) return { reason: 'too-large' }
  const result = await files.update(root, current.path, () => text, { expect: { version: current.version } })
  return 'reason' in result ? result : { ok: true, id: current.thread.id }
}

async function sourceMatches(
  files: Files,
  root: AbsolutePath,
  threadId: string,
  messageId: string,
  fingerprint: string
): Promise<boolean> {
  const folder = folderFor(threadId)
  if (!folder) return false
  const current = await loadThread(files, root, folder, threadId)
  if (!openSource(current)) return false
  const message = await readUnchangedMessage(files, root, folder, messageId, fingerprint)
  return (
    message !== undefined && (await safeReferences(files, root, [...current.thread.references, ...message.references]))
  )
}

function openSource(current: Awaited<ReturnType<typeof loadThread>>): current is LoadedThread {
  return !('reason' in current) && current.thread.lifecycle === 'open'
}

function sourceMessagePath(folder: EntryPath, id: string): EntryPath | undefined {
  return v.is(inboxIdSchema, id) ? childEntry(folder, id + '.md') : undefined
}

async function readUnchangedMessage(
  files: Files,
  root: AbsolutePath,
  folder: EntryPath,
  messageId: string,
  fingerprint: string
): Promise<Message | undefined> {
  const path = sourceMessagePath(folder, messageId)
  if (!path || (await files.kind(root, path, { follow: false })) !== 'file') return undefined
  const source = await files.readText(root, path, { maxBytes })
  return matchingMessage(source, fingerprint)
}

function matchingMessage(source: ReadTextResult, fingerprint: string): Message | undefined {
  if ('reason' in source || source.version !== fingerprint) return undefined
  const message = readMessage(source.text)
  return 'reason' in message ? undefined : message
}

const ignoreLine = '/.minimap/chats/'

export function createInboxThreadWriter(files: Files) {
  // Archivieren, Wiederöffnen, Löschen und Senden laufen je Umgebung geordnet.
  const queue = new Map<AbsolutePath, Promise<unknown>>()

  async function serialize<T>(root: AbsolutePath, work: () => Promise<T>): Promise<T> {
    const next = (queue.get(root) ?? Promise.resolve()).then(work)
    queue.set(root, next)
    try {
      return await next
    } finally {
      if (queue.get(root) === next) queue.delete(root)
    }
  }

  return {
    create: (root: AbsolutePath, input: NewChatInput) => serialize(root, () => createChat(files, root, input)),
    send: (root: AbsolutePath, input: SendChatMessage) =>
      serialize(root, () => publishMessage(files, root, localMessage(randomUUID(), input.threadId, input))),
    publishMessage: (root: AbsolutePath, message: Message, live?: () => Promise<boolean>) =>
      serialize(root, () => publishMessage(files, root, message, live)),
    sourceMatches: (root: AbsolutePath, threadId: string, messageId: string, fingerprint: string) =>
      sourceMatches(files, root, threadId, messageId, fingerprint),
    change: (root: AbsolutePath, input: ChangeChat) => serialize(root, () => changeChat(files, root, input)),
    async ignoreOffered(root: AbsolutePath): Promise<boolean> {
      const current = await files.readText(root, ignoreFile, { maxBytes })
      return 'reason' in current ? current.reason === 'missing' : !hasIgnoreLine(current.text)
    },
    async ignore(root: AbsolutePath): Promise<IgnoreChatResult> {
      const kind = await files.kind(root, ignoreFile, { follow: false })
      if (kind !== 'file' && (typeof kind === 'string' || kind.reason !== 'missing')) return outside
      const result = await files.update(
        root,
        ignoreFile,
        (text) => {
          if (hasIgnoreLine(text ?? '')) return undefined
          const eol = text?.includes('\r\n') ? '\r\n' : '\n'
          const prefix = text && !text.endsWith('\n') ? text + eol : (text ?? '')
          return prefix + ignoreLine + eol
        },
        { create: true }
      )
      return 'reason' in result ? result : { ok: true }
    }
  }
}

function hasIgnoreLine(text: string): boolean {
  return text.split(/\r?\n/).some((line) => [ignoreLine, '.minimap/chats/'].includes(line.trim()))
}

export type InboxThreadWriter = ReturnType<typeof createInboxThreadWriter>
