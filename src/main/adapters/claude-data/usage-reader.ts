/**
 * Liest den Verbrauch der Sessions einer Umgebung aus den Transkripten unter
 * `~/.claude/projects/` (kosten/02): je Session `<Session>.jsonl` und
 * `<Session>/subagents/agent-<ID>.jsonl`, in den Projektordnern der Umgebung und
 * ihrer Worktrees. Jede Datei wird ab der zuletzt gelesenen Stelle
 * weitergelesen; eine ersetzte, gekürzte oder an Ort und Stelle neu geschriebene
 * Datei von vorn. Bei Subagenten kommt der Typ aus `agent-<ID>.meta.json`
 * dazu (kosten/12). Nicht gelesen wird `subagents/model-calls/` (Verdichtungen
 * zählen nur im gemeldeten Betrag).
 */
import { createHash } from 'node:crypto'
import { open, readdir, readFile as readText, type FileHandle } from 'node:fs/promises'
import { join } from 'node:path'
import { sessionIdFrom, type SessionId } from '../../../shared/brands'
import { emptyFileUsage, takeUsageLines, usageFileKey, type UsageContext } from '../../../shared/claude-data/usage-file'
import {
  projectFolderName,
  type FileRead,
  type SessionRead,
  type UsageScope,
  type UsageState
} from '../../../shared/claude-data/usage-session'
import { subagentMetaOf } from '../../../shared/claude-data/usage-metrics'
import { dayReader } from '../../../shared/claude-data/usage-sums'
import type { UsageTranscripts } from '../../ports/usage-transcripts'
import { readWholeLines } from './follow-lines'

/** So viel vom Anfang einer Datei zeigt, ob sie neu geschrieben wurde. */
const HEAD_BYTES = 1024
const AGENT_FILE = /^agent-(.+)\.jsonl$/

interface SessionFiles {
  main?: string
  subagents: Map<string, string>
}

export function usageTranscripts(claudeDir: () => string): UsageTranscripts {
  return { read: (scope, previous) => readUsage(join(claudeDir(), 'projects'), scope, previous) }
}

/**
 * Der neue Stand. Sessions, deren Transkript nicht mehr da liegt, behalten ihre
 * Summen mit `missing`. Ist `projects/` nicht lesbar, bleibt der alte Stand.
 */
export async function readUsage(
  projects: string,
  scope: UsageScope,
  previous: UsageState = { sessions: {} }
): Promise<UsageState> {
  const folders = await projectFolders(projects, scope)
  if (!folders) return previous
  const found = await sessionFiles(folders)
  const seen = new Map<string, string>()
  for (const read of Object.values(previous.sessions)) {
    for (const [file, counted] of countedFiles(read)) for (const id of countedIds(counted)) seen.set(id, file)
  }
  const context = { seen, dayOf: dayReader(scope.timeZone) }
  const sessions: Record<string, SessionRead> = {}
  for (const [sessionId, files] of found) {
    sessions[sessionId] = await readSession(sessionId, files, previous.sessions[sessionId], context)
  }
  for (const [sessionId, before] of Object.entries(previous.sessions)) {
    sessions[sessionId] ??= { ...before, missing: true }
  }
  return { sessions }
}

async function readSession(
  sessionId: SessionId,
  files: SessionFiles,
  before: SessionRead | undefined,
  context: Omit<UsageContext, 'file'>
): Promise<SessionRead> {
  const read: SessionRead = { sessionId, subagents: { ...before?.subagents }, missing: files.main === undefined }
  const main =
    files.main === undefined
      ? before?.main
      : await readFile(files.main, before?.main, { ...context, file: usageFileKey(sessionId) })
  if (main) read.main = main
  for (const [agentId, path] of files.subagents) {
    const file = usageFileKey(sessionId, agentId)
    const agent = await readFile(path, before?.subagents[agentId], { ...context, file })
    if (agent) read.subagents[agentId] = await withMeta(agent, path)
  }
  return read
}

/**
 * Liest `agent-<ID>.meta.json` neben dem Transkript, solange der Typ des
 * Subagenten nicht bekannt ist (kosten/12); er ändert sich nicht mehr. Fehlt
 * die Datei oder ist sie halb geschrieben, folgt der nächste Versuch beim
 * nächsten Lesen.
 */
async function withMeta(agent: FileRead, path: string): Promise<FileRead> {
  if (agent.meta) return agent
  const text = await readText(path.replace(/\.jsonl$/, '.meta.json'), 'utf8').catch(() => undefined)
  const meta = text === undefined ? undefined : subagentMetaOf(text)
  return meta ? { ...agent, meta } : agent
}

/** Die Projektordner, deren Name mit dem der Umgebung oder eines Worktrees beginnt; `undefined`, wenn `projects/` nicht lesbar ist. */
async function projectFolders(projects: string, scope: UsageScope): Promise<string[] | undefined> {
  const prefixes = [scope.environment, ...scope.worktrees].map(projectFolderName)
  const entries = await readdir(projects, { withFileTypes: true }).catch(() => undefined)
  return entries
    ?.filter((entry) => entry.isDirectory() && prefixes.some((prefix) => entry.name.startsWith(prefix)))
    .map((entry) => join(projects, entry.name))
    .sort()
}

/** Die Dateien je Session. Liegt eine Session in zwei Ordnern, gilt der erste. */
async function sessionFiles(folders: string[]): Promise<Map<SessionId, SessionFiles>> {
  const found = new Map<SessionId, SessionFiles>()
  const filesOf = (id: SessionId): SessionFiles => {
    const known = found.get(id) ?? { subagents: new Map<string, string>() }
    found.set(id, known)
    return known
  }
  for (const folder of folders) {
    for (const entry of await readdir(folder, { withFileTypes: true }).catch(() => [])) {
      const id = sessionIdFrom(entry.name.replace(/\.jsonl$/, ''))
      if (!id) continue
      if (entry.isFile() && entry.name.endsWith('.jsonl')) filesOf(id).main ??= join(folder, entry.name)
      else if (entry.isDirectory()) await addSubagents(join(folder, entry.name, 'subagents'), id, filesOf)
    }
  }
  return found
}

async function addSubagents(folder: string, id: SessionId, filesOf: (id: SessionId) => SessionFiles): Promise<void> {
  for (const entry of await readdir(folder, { withFileTypes: true }).catch(() => [])) {
    const agentId = AGENT_FILE.exec(entry.name)?.[1]
    if (!agentId || !entry.isFile()) continue
    const { subagents } = filesOf(id)
    if (!subagents.has(agentId)) subagents.set(agentId, join(folder, entry.name))
  }
}

/** Liest eine Datei weiter oder neu. Ist sie nicht lesbar, bleibt der alte Stand. */
async function readFile(
  path: string,
  before: FileRead | undefined,
  context: UsageContext
): Promise<FileRead | undefined> {
  const handle = await open(path, 'r').catch(() => undefined)
  if (!handle) return before
  let read: FileRead | undefined
  try {
    const stats = await handle.stat({ bigint: true })
    const identity = `${stats.dev}:${stats.ino}`
    const size = Number(stats.size)
    read = before && (await continues(handle, before, identity, size)) ? structuredClone(before) : undefined
    if (!read) {
      forget(before, context)
      read = { mark: { path, identity, size: 0, offset: 0, head: '', headBytes: 0 }, usage: emptyFileUsage() }
    }
    const { usage } = read
    const offset = await readWholeLines(handle, read.mark.offset, size, (text) => takeUsageLines(usage, text, context))
    const headBytes = Math.min(offset, HEAD_BYTES)
    const head = headBytes === read.mark.headBytes ? read.mark.head : await headOf(handle, headBytes)
    read.mark = { path, identity, size, offset, head, headBytes }
    return read
  } catch {
    // Was dieser Versuch gezählt hat, zählt nicht; die alten IDs gelten wieder.
    forget(read, context)
    for (const id of countedIds(before)) context.seen.set(id, context.file)
    return before
  } finally {
    await handle.close()
  }
}

/** Dieselbe Datei, nicht kürzer und mit demselben Anfang: Es wurde nur angehängt. */
async function continues(handle: FileHandle, { mark }: FileRead, identity: string, size: number): Promise<boolean> {
  if (mark.identity !== identity || size < mark.offset) return false
  return mark.headBytes === 0 || (await headOf(handle, mark.headBytes)) === mark.head
}

async function headOf(handle: FileHandle, bytes: number): Promise<string> {
  const buffer = Buffer.alloc(bytes)
  const { bytesRead } = await handle.read(buffer, 0, bytes, 0)
  return createHash('sha256').update(buffer.subarray(0, bytesRead)).digest('hex')
}

/** Die IDs einer neu zu lesenden Datei zählen wieder frei. */
function forget(read: FileRead | undefined, { seen, file }: UsageContext): void {
  for (const id of countedIds(read)) if (seen.get(id) === file) seen.delete(id)
}

/** Die gelesenen Dateien einer Session nach ihrem Schlüssel. */
function countedFiles(read: SessionRead): [string, FileRead][] {
  const files = Object.entries(read.subagents).map(([agentId, file]): [string, FileRead] => [
    usageFileKey(read.sessionId, agentId),
    file
  ])
  return read.main ? [[usageFileKey(read.sessionId), read.main], ...files] : files
}

function countedIds(read: FileRead | undefined): string[] {
  return read?.usage.messageIds ?? []
}
