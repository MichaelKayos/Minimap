import * as v from 'valibot'
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { inboxIdSchema, type InboxDiagnostic, type InboxMessage, type Thread } from '../../shared/agent-inbox/model'
import type { AgentProfile } from '../../shared/agent-profiles/model'
import { profileIdOf, readProfileFile } from '../../shared/agent-profiles/read'
import type { EnvironmentFiles, FolderEntry, Refused } from '../ports/environment-files'
import { readMessage, readThread } from './markdown'

const metadataDir = childEntry(ROOT_ENTRY, '.minimap')
const chatDir = childEntry(metadataDir, 'chats')
const profileDir = childEntry(metadataDir, 'agents')
const maxBytes = 65_536
const threadBatchSize = 8

type MessageCandidate = Omit<InboxMessage, 'isNew'>
type ScannedThread = Thread & { messages: MessageCandidate[] }

export interface InboxScan {
  threads: ScannedThread[]
  profiles: AgentProfile[]
  diagnostics: InboxDiagnostic[]
  /** Auch unlesbare Nachrichten gehören bei der Baseline zur Historie. */
  seenMessageIds: Set<string>
  /** Bei einer unvollständigen Liste kann keine Baseline übernommen werden. */
  complete: boolean
}

// Passive Rückgaben können nur einen noch sichtbaren Auftrag mit
// Antworterwartung fortsetzen. Ohne Auftrag gibt es keinen automatischen Start.
export function hasDeliveryRequests(threads: InboxScan['threads']) {
  return threads.some((thread) => thread.messages.some((m) => m.schemaVersion === 2 && m.expectsResponse))
}

/** Ob das Projekt ein Profil mit dieser Kennung hat, auch ein unlesbares. */
export function ownsProfile({ profiles, diagnostics }: Pick<InboxScan, 'profiles' | 'diagnostics'>, id: string) {
  const entry = childEntry(profileDir, id + '.md')
  return profiles.some((profile) => profile.id === id) || diagnostics.some((problem) => problem.entry === entry)
}

type ReadFiles = Pick<EnvironmentFiles, 'kind' | 'list' | 'childNames' | 'readText' | 'checkReference'>
type ReadProblem = { reason: InboxDiagnostic['reason'] }

function isFile(entry: FolderEntry): boolean {
  return entry.kind === 'file'
}

function filesWithSuffix(entries: FolderEntry[]): FolderEntry[] {
  return entries.filter(({ name }) => name.endsWith('.md') && !name.startsWith('.'))
}

type Referenced = Pick<Thread, 'references'> & Pick<InboxMessage, 'context'>

function pathsOf(item: Referenced) {
  return [
    ...item.references.flatMap((reference) => (reference.kind === 'epic' ? [] : [reference.path])),
    ...(item.context?.artifacts ?? [])
  ]
}

class Scan {
  readonly result: InboxScan = {
    threads: [],
    profiles: [],
    diagnostics: [],
    seenMessageIds: new Set<string>(),
    complete: true
  }

  constructor(files: ReadFiles, root: AbsolutePath) {
    this.files = files
    this.root = root
  }

  private readonly files: ReadFiles
  private readonly root: AbsolutePath

  problem(entry: EntryPath, kind: InboxDiagnostic['kind'], reason: InboxDiagnostic['reason']): void {
    this.result.diagnostics.push({ entry, kind, reason })
  }

  private rejectFolder(entry: EntryPath, problem: Refused): FolderEntry[] {
    if (problem.reason !== 'missing') {
      this.result.complete = false
      this.problem(entry, 'folder', problem.reason)
    }
    return []
  }

  async folder(entry: EntryPath): Promise<FolderEntry[]> {
    const kind = await this.files.kind(this.root, entry, { follow: false })
    if (typeof kind !== 'string') return this.rejectFolder(entry, kind)
    if (kind !== 'folder') {
      this.problem(entry, 'folder', kind === 'link' ? 'outside' : 'not-a-file')
      return []
    }
    const items = await this.files.list(this.root, entry, { links: true })
    return Array.isArray(items) ? items : this.rejectFolder(entry, items)
  }

  async read<T extends object>(
    entry: EntryPath,
    kind: InboxDiagnostic['kind'],
    found: FolderEntry,
    parse: (text: string) => T | ReadProblem
  ): Promise<{ value: T; fingerprint: string } | undefined> {
    if (!isFile(found)) {
      this.problem(entry, kind, found.kind === 'link' ? 'outside' : 'not-a-file')
      return
    }
    const text = await this.files.readText(this.root, entry, { maxBytes })
    if ('reason' in text) {
      this.problem(entry, kind, text.reason)
      return
    }
    const value = parse(text.text)
    if ('reason' in value) {
      this.problem(entry, kind, value.reason)
      return
    }
    return { value, fingerprint: text.version }
  }

  async safeReferences(entry: EntryPath, kind: 'thread' | 'message', data: Referenced): Promise<boolean> {
    for (const path of pathsOf(data)) {
      if ((await this.files.checkReference(this.root, path)) === undefined) {
        this.problem(entry, kind, 'unsafe-reference')
        return false
      }
    }
    return true
  }

  async profile(found: FolderEntry): Promise<void> {
    const entry = childEntry(profileDir, found.name)
    if (!entry) return
    if (!profileIdOf(found.name)) {
      this.problem(entry, 'profile', 'id-mismatch')
      return
    }
    const profile = await this.read<AgentProfile>(entry, 'profile', found, (text) => readProfileFile(found.name, text))
    if (profile) this.result.profiles.push(profile.value)
  }

  async message(folder: EntryPath, threadId: string, found: FolderEntry): Promise<MessageCandidate | undefined> {
    const id = found.name.slice(0, -3)
    const entry = childEntry(folder, found.name)
    if (!entry) return
    if (!v.is(inboxIdSchema, id)) {
      this.problem(entry, 'message', 'id-mismatch')
      return
    }
    const message = await this.read(entry, 'message', found, readMessage)
    if (!message) return
    if (message.value.id !== id || message.value.threadId !== threadId) {
      this.problem(entry, 'message', 'id-mismatch')
      return
    }
    if (!(await this.safeReferences(entry, 'message', message.value))) return
    return { ...message.value, fingerprint: message.fingerprint }
  }

  async addThread(found: FolderEntry, cached: InboxScan | undefined, remember: Map<string, InboxScan>): Promise<void> {
    if (cached) {
      this.mergeThread(cached)
      remember.set(found.name, cached)
      return
    }
    const reader = new Scan(this.files, this.root)
    await reader.readThread(found)
    const result = reader.result
    this.mergeThread(result)
    if (found.kind === 'folder' && reusableThread(result)) remember.set(found.name, result)
  }

  private mergeThread(result: InboxScan): void {
    this.result.complete &&= result.complete
    for (const id of result.seenMessageIds) this.result.seenMessageIds.add(id)
    for (const diagnostic of result.diagnostics) this.result.diagnostics.push(diagnostic)
    // Die globale Prüfung ersetzt Nachrichtenlisten. Im Cache bleiben die ungefilterten Dateien.
    for (const thread of result.threads) this.result.threads.push({ ...thread, messages: [...thread.messages] })
  }

  private async readThread(found: FolderEntry): Promise<void> {
    const folder = childEntry(chatDir, found.name)
    if (!folder || !v.is(inboxIdSchema, found.name)) return
    const entries = await this.folder(folder)
    const messages = filesWithSuffix(entries).filter((entry) => entry.name !== 'thread.md')
    this.rememberMessageNames(messages)
    const thread = await this.threadMetadata(folder, found.name, entries)
    if (!thread) return
    const accepted: MessageCandidate[] = []
    for (const message of messages) {
      const candidate = await this.message(folder, found.name, message)
      if (candidate) accepted.push(candidate)
    }
    this.result.threads.push({ ...thread, messages: accepted })
  }

  private rememberMessageNames(messages: FolderEntry[]): void {
    for (const message of messages) {
      const id = message.name.slice(0, -3)
      if (v.is(inboxIdSchema, id)) this.result.seenMessageIds.add(id)
    }
  }

  async threadMetadata(folder: EntryPath, id: string, entries: FolderEntry[]): Promise<Thread | undefined> {
    const metadata = entries.find((entry) => entry.name === 'thread.md')
    const entry = childEntry(folder, 'thread.md')
    if (!metadata) {
      if (entries.length) this.problem(entry, 'thread', 'missing')
      return
    }
    const thread = await this.read(entry, 'thread', metadata, readThread)
    if (!thread) return
    if (thread.value.id !== id) {
      this.problem(entry, 'thread', 'id-mismatch')
      return
    }
    if (await this.safeReferences(entry, 'thread', thread.value)) return thread.value
  }
}

// Für das Senden in einen bestehenden Chat genügt eine sichtbare, eindeutige
// Nachricht. Andere Unterhaltungen liefern nur Dateinamen, niemals Inhalte.
async function otherNames(scan: Scan, files: ReadFiles, root: AbsolutePath, folders: FolderEntry[], threadId: string) {
  const names = new Set<string>()
  const others = folders.filter(
    (item) => item.kind === 'folder' && item.name !== threadId && v.is(inboxIdSchema, item.name)
  )
  if (files.childNames && others.length > 0) {
    const found = await files.childNames(
      root,
      chatDir,
      others.map((entry) => entry.name)
    )
    return 'reason' in found ? undefined : found
  }
  for (let i = 0; i < others.length; i += threadBatchSize) {
    await Promise.all(
      others.slice(i, i + threadBatchSize).map(async (item) => {
        const folder = childEntry(chatDir, item.name)
        if (!folder) return
        for (const entry of await scan.folder(folder)) names.add(entry.name)
      })
    )
  }
  return names
}

async function validParent(
  scan: Scan,
  folder: EntryPath,
  entries: FolderEntry[],
  other: Set<string>,
  candidate: MessageCandidate
) {
  const parent = candidate.replyTo
  if (!parent) return candidate.kind !== 'response' && candidate.kind !== 'decision'
  if (parent === candidate.id || other.has(parent + '.md')) return false
  const reply = entries.find((item) => item.name === parent + '.md')
  return !!reply && !!(await scan.message(folder, candidate.threadId, reply))
}

async function visibleWitness(
  scan: Scan,
  folder: EntryPath,
  entries: FolderEntry[],
  other: Set<string>,
  threadId: string,
  actor: string
) {
  for (const found of filesWithSuffix(entries)) {
    if (found.name === 'thread.md' || other.has(found.name)) continue
    const candidate = await scan.message(folder, threadId, found)
    if (!candidate || !(candidate.from === actor || candidate.to.includes(actor))) continue
    if (await validParent(scan, folder, entries, other, candidate)) return candidate
  }
}

export async function visibleThread(files: ReadFiles, root: AbsolutePath, threadId: string, actor: string) {
  const scan = new Scan(files, root)
  const folder = childEntry(chatDir, threadId)
  if (!folder || !v.is(inboxIdSchema, threadId)) return
  const folders = await scan.folder(chatDir)
  if (!folders.some((item) => item.kind === 'folder' && item.name === threadId)) return
  const entries = await scan.folder(folder)
  const thread = await scan.threadMetadata(folder, threadId, entries)
  if (!thread?.participants.includes(actor)) return
  const other = await otherNames(scan, files, root, folders, threadId)
  if (!other || !scan.result.complete) return
  const witness = await visibleWitness(scan, folder, entries, other, threadId, actor)
  if (witness) return { ...thread, messages: [witness] }
}

function reviewMessages(scan: InboxScan): void {
  const count = new Map<string, number>()
  for (const thread of scan.threads) {
    for (const message of thread.messages) count.set(message.id, (count.get(message.id) ?? 0) + 1)
  }
  for (const thread of scan.threads) {
    const available = new Set(
      thread.messages.filter((message) => count.get(message.id) === 1).map((message) => message.id)
    )
    thread.messages = thread.messages
      .filter((message) => {
        const reason = relationshipProblem(message, count, available)
        if (!reason) return true
        scan.diagnostics.push({ entry: `${chatDir}/${thread.id}/${message.id}.md`, kind: 'message', reason })
        return false
      })
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id))
  }
}

function relationshipProblem(
  message: MessageCandidate,
  count: ReadonlyMap<string, number>,
  available: ReadonlySet<string>
): InboxDiagnostic['reason'] | undefined {
  if (count.get(message.id) !== 1) return 'duplicate-id'
  if (message.replyTo && message.replyTo !== message.id && available.has(message.replyTo)) return undefined
  if (message.replyTo || message.kind === 'response' || message.kind === 'decision') return 'missing-reply'
  return undefined
}

const hasFileReference = (item: Referenced): boolean => pathsOf(item).length > 0

function reusableThread(result: InboxScan): boolean {
  const thread = result.threads[0]
  return (
    result.complete &&
    result.diagnostics.length === 0 &&
    thread !== undefined &&
    !hasFileReference(thread) &&
    !thread.messages.some(hasFileReference)
  )
}

export async function scanProfiles(files: ReadFiles, root: AbsolutePath, only?: readonly string[]) {
  const scan = new Scan(files, root)
  const metadata = await scan.folder(metadataDir)
  if (metadata.some(({ name }) => name === 'agents')) {
    for (const entry of filesWithSuffix(await scan.folder(profileDir))) {
      if (!only || only.includes('agent:' + entry.name.slice(0, -3))) await scan.profile(entry)
    }
  }
  return { scan, metadata }
}

async function scanInbox(
  files: ReadFiles,
  root: AbsolutePath,
  reuse: (entry: FolderEntry) => InboxScan | undefined,
  remember: Map<string, InboxScan>
): Promise<InboxScan> {
  const { scan, metadata } = await scanProfiles(files, root)
  if (metadata.some(({ name }) => name === 'chats')) {
    const entries = await scan.folder(chatDir)
    // Ein Chat liest seine Dateien weiterhin nacheinander. Nur die Chats einer Gruppe lesen parallel.
    for (let at = 0; at < entries.length; at += threadBatchSize) {
      await Promise.all(
        entries.slice(at, at + threadBatchSize).map((entry) => scan.addThread(entry, reuse(entry), remember))
      )
    }
  }
  const { result } = scan
  result.threads.sort((a, b) => a.id.localeCompare(b.id))
  result.profiles.sort((a, b) => a.id.localeCompare(b.id))
  reviewMessages(result)
  return result
}

/** Vollscan ohne Änderungsliste, sonst Lesezugriffe nur auf geänderte oder ungeeignete Chats. */
export function createInboxScanner(files: ReadFiles, root: AbsolutePath) {
  let safeChats = new Map<string, InboxScan>()
  return async (dirty?: ReadonlySet<string>): Promise<InboxScan> => {
    const remember = new Map<string, InboxScan>()
    const reuse = (entry: FolderEntry) =>
      dirty && entry.kind === 'folder' && !dirty.has(entry.name) ? safeChats.get(entry.name) : undefined
    const result = await scanInbox(files, root, reuse, remember)
    for (const thread of result.threads) {
      const raw = remember.get(thread.id)?.threads[0]
      if (raw && raw.messages.length !== thread.messages.length) remember.delete(thread.id)
    }
    safeChats = result.complete ? remember : new Map<string, InboxScan>()
    return result
  }
}
