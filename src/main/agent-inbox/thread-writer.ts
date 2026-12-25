import { inboxIgnore } from './inbox-ignore'
import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type { ChangeChat, ChatWriteResult, NewChatInput, SendChatMessage } from '../../shared/agent-inbox/chat-writes'
import { inboxIdSchema, messageSchema, threadSchema, type Thread } from '../../shared/agent-inbox/model'
import { splitHead } from '../../shared/frontmatter'
import { createSerially } from '../../shared/util/serially'
import { readYamlHead } from '../../shared/yaml-head'
import type { EnvironmentFiles, ReadTextResult } from '../ports/environment-files'
import { readMessage, readThread } from './markdown'
import { completeHandoff } from './handoff'
import { messageText, threadText, type PublicationDocument } from './publication-document'
import { createPublisher, type BeforeReservation, type PublicationRequest } from './publication'
import type { InboxJournal } from '../ports/inbox-journal'

type Files = Pick<
  EnvironmentFiles,
  'hash' | 'kind' | 'makeFolder' | 'readText' | 'update' | 'createExclusive' | 'remove' | 'checkReference'
>
type Message = v.InferOutput<typeof messageSchema>
type LoadedThread = { path: EntryPath; thread: Thread; text: string; version: string }
const metadata = childEntry(ROOT_ENTRY, '.minimap')
const chats = childEntry(metadata, 'chats')
const owner = 'human:owner'
const outside = { reason: 'outside' } as const
const maxBytes = 65_536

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
    priority: input.priority,
    references: input.references,
    correlationId: id,
    replyTo: 'threadId' in input ? (input.replyTo ?? null) : null,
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
  const written = await files.createExclusive(
    root,
    path,
    text,
    live,
    message.schemaVersion === 2 ? 'atomic' : undefined
  )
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
  const next =
    current.thread.schemaVersion === 2 ? { ...message, schemaVersion: current.thread.schemaVersion } : message
  return putMessageOnce(files, root, folder, next, live)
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
  return saved.text === messageText(message) ? { ok: true, id: message.id } : result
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
  const written = await files.createExclusive(root, childEntry(folder, 'thread.md'), text)
  if ('reason' in written) return written
  const result = await putMessage(files, root, folder, message)
  return 'reason' in result ? result : { ok: true, id: message.threadId }
}

async function prepareFolder(
  files: Files,
  root: AbsolutePath,
  folder: EntryPath,
  thread: Thread,
  live: () => Promise<boolean>,
  recover: boolean
) {
  const text = threadText(thread)
  if (!fits(text)) return { reason: 'too-large' } as const
  if ('reason' in readThread(text)) return { reason: 'invalid-fields' } as const
  if (!(await safeReferences(files, root, thread.references))) return { reason: 'unsafe-reference' } as const
  const unavailable = await ensureChatDirectory(files, root)
  if (unavailable) return unavailable
  const made = await files.makeFolder(root, folder)
  if (typeof made !== 'string') return made
  if (made !== 'created' && !recover) return { reason: 'exists' } as const
  if (!(await safeFolders(files, root, folder))) return outside
  const path = childEntry(folder, 'thread.md')
  const saved = await files.createExclusive(root, path, text, live, 'atomic')
  if (!('reason' in saved)) return
  if (!recover || saved.reason !== 'exists') return saved
  const loaded = await loadThread(files, root, folder, thread.id)
  if ('reason' in loaded || loaded.text !== text) return { reason: 'exists' } as const
}

async function verifyPublished(
  files: Files,
  root: AbsolutePath,
  folder: EntryPath,
  message: Message,
  text: string
): Promise<ChatWriteResult> {
  const path = childEntry(folder, message.id + '.md')
  if (
    !path ||
    !(await safeFolders(files, root, folder)) ||
    (await files.kind(root, path, { follow: false })) !== 'file'
  )
    return { reason: 'exists' }
  const current = await files.readText(root, path, { maxBytes })
  return !('reason' in current) && current.text === text ? { ok: true, id: message.id } : { reason: 'exists' }
}

async function savePublication(
  files: Files,
  root: AbsolutePath,
  { message, thread }: PublicationDocument,
  phase: 'new' | 'recover' | 'published',
  live: () => Promise<boolean>
): Promise<ChatWriteResult> {
  const folder = folderFor(message.threadId)
  const text = messageText(message)
  if (!fits(text)) return { reason: 'too-large' }
  if (!folder || 'reason' in readMessage(text)) return { reason: 'invalid-fields' }
  if (phase === 'published') return verifyPublished(files, root, folder, message, text)
  const references = message.context?.artifacts ?? []
  for (const path of references) if (!(await files.checkReference(root, path))) return { reason: 'unsafe-reference' }
  if (thread) {
    if (message.replyTo || !recipientsAllowed(message, thread)) return { reason: 'invalid-recipients' }
    const refusal = await prepareFolder(files, root, folder, thread, live, phase === 'recover')
    if (refusal) return refusal
  }
  return publishMessage(files, root, message, live)
}

async function changeChat(
  files: Files,
  root: AbsolutePath,
  { threadId, change }: ChangeChat,
  guard?: (thread: Thread) => Promise<boolean>
): Promise<ChatWriteResult> {
  const folder = folderFor(threadId)
  if (!folder) return { reason: 'invalid-fields' }
  const current = await loadThread(files, root, folder, threadId)
  if ('reason' in current) return current
  if (guard && !(await guard(current.thread))) return { reason: 'changed' }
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
  const document = head && readYamlHead(head.yaml)?.document
  if (!document) return { reason: 'invalid-fields' }
  const field = change.kind === 'rename' ? 'title' : 'lifecycle'
  const value = change.kind === 'rename' ? change.title : change.kind === 'archive' ? 'archived' : 'open'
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

export function createInboxThreadWriter(files: Files) {
  // Archivieren, Wiederöffnen, Löschen und Senden laufen je Umgebung geordnet.
  const serially = createSerially()
  const publish = createPublisher((text) => files.hash.sha256OfText(text))

  return {
    publish: (
      root: AbsolutePath,
      journal: InboxJournal,
      command: PublicationRequest,
      live: () => Promise<boolean>,
      checks?: { witness: (() => Promise<boolean>) | undefined; before: BeforeReservation }
    ) =>
      serially(root, async () => {
        if (checks?.witness && !(await checks.witness())) return { reason: 'missing' } as const
        return publish(
          journal,
          command,
          live,
          (docs, phase) => {
            return savePublication(files, root, docs, phase, live)
          },
          checks?.before
        )
      }),
    create: (root: AbsolutePath, input: NewChatInput) => serially(root, () => createChat(files, root, input)),
    send: (root: AbsolutePath, input: SendChatMessage) =>
      serially(root, () => publishMessage(files, root, localMessage(randomUUID(), input.threadId, input))),
    publishMessage: (root: AbsolutePath, message: Message, live?: () => Promise<boolean>) =>
      serially(root, () => publishMessage(files, root, message, live)),
    sourceMatches: (root: AbsolutePath, threadId: string, messageId: string, fingerprint: string) =>
      sourceMatches(files, root, threadId, messageId, fingerprint),
    change: (root: AbsolutePath, input: ChangeChat, guard?: (thread: Thread) => Promise<boolean>) =>
      serially(root, () => changeChat(files, root, input, guard)),
    ...inboxIgnore(files)
  }
}

export type InboxThreadWriter = ReturnType<typeof createInboxThreadWriter>
