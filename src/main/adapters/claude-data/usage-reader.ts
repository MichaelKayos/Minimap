/**
 * Liest den Verbrauch der Sessions einer Umgebung aus den Transkripten unter
 * `~/.claude/projects/` (kosten/02): je Session `<Session>.jsonl` und
 * `<Session>/subagents/agent-<ID>.jsonl`, in den Projektordnern der Umgebung und
 * ihrer Worktrees (`projectFolders`). Jede Datei wird ab der zuletzt gelesenen Stelle
 * weitergelesen; eine ersetzte, gekürzte oder an Ort und Stelle neu geschriebene
 * Datei von vorn. Bei Subagenten kommt der Typ aus `agent-<ID>.meta.json`
 * dazu (kosten/12). Nicht gelesen wird `subagents/model-calls/` (Verdichtungen
 * zählen nur im gemeldeten Betrag).
 */
import { createHash } from 'node:crypto'
import { open, readdir, readFile as readText, type FileHandle } from 'node:fs/promises'
import { join, sep } from 'node:path'
import { sessionIdFrom, type SessionId } from '../../../shared/brands'
import { emptyFileUsage, takeUsageLines, usageFileKey, type UsageContext } from '../../../shared/claude-data/usage-file'
import {
  projectFolderKey,
  projectFolderName,
  type FileRead,
  type SessionRead,
  type UsageScope,
  type UsageState
} from '../../../shared/claude-data/usage-session'
import { subagentMetaOf } from '../../../shared/claude-data/usage-metrics'
import { dayReader } from '../../../shared/claude-data/usage-sums'
import type { UsageFolder, UsageTranscripts } from '../../ports/usage-transcripts'
import { readWholeLines } from './follow-lines'

/** So viel vom Anfang einer Datei zeigt, ob sie neu geschrieben wurde. */
const HEAD_BYTES = 1024
const AGENT_FILE = /^agent-(.+)\.jsonl$/

interface SessionFiles {
  main?: string
  subagents: Map<string, string>
}

/** `folders`: die Ordner aller Konten, bei jedem Lesen neu gefragt (mehrere-konten/03); ohne Angabe nur `claudeDir`. */
export function usageTranscripts(
  claudeDir: () => string,
  folders: () => Promise<readonly UsageFolder[]> = async () => [{ folder: claudeDir(), localId: (id) => id }]
): UsageTranscripts {
  return {
    read: async (scope, previous) => readUsage(await folders(), scope, previous)
  }
}

/** Die Projektordner eines Kontos; `folders` fehlt, wenn `projects/` nicht lesbar ist. */
interface AccountProjects extends Pick<UsageFolder, 'localId'> {
  projects: string
  folders: string[] | undefined
}

/**
 * Der neue Stand. Sessions, deren Transkript nicht mehr da liegt, behalten ihre
 * Summen mit `missing`. Ist `projects/` eines Kontos nicht lesbar, bleibt dessen alter Stand.
 */
async function readUsage(
  accounts: readonly UsageFolder[],
  scope: UsageScope,
  previous: UsageState = { sessions: {} }
): Promise<UsageState> {
  const places = await Promise.all(
    accounts.map(async ({ folder, localId, silent }): Promise<AccountProjects> => {
      const projects = join(folder, 'projects')
      return { projects, localId, folders: silent ? undefined : await projectFolders(projects, scope) }
    })
  )
  const unread = places.filter(({ folders }) => !folders).map(({ projects }) => projects + sep)
  if (unread.length === places.length) return previous
  const found = await sessionFiles(places)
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
    const path = (before.main ?? Object.values(before.subagents)[0])?.mark.path ?? ''
    sessions[sessionId] ??= unread.some((folder) => path.startsWith(folder)) ? before : { ...before, missing: true }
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

/** Worktrees, die Claude Code selbst im Ordner anlegt (`.claude/worktrees/<Name>`), als Anfang des Projektordners. */
const CLAUDE_WORKTREES = projectFolderName('/.claude/worktrees/')

/**
 * Die Projektordner der Umgebung und ihrer Worktrees: genau ihr Name (`projectFolderName`), unter Windows und macOS
 * ohne Groß und klein; dazu die Worktrees von Claude Code in der Umgebung, auch entfernte, die Git nicht mehr nennt.
 * Nachbarordner mit gleichem Anfang (`/x/app2`, `/x/app-alt`) gehören nicht dazu. `undefined`, wenn `projects/`
 * nicht lesbar ist.
 */
async function projectFolders(projects: string, scope: UsageScope): Promise<string[] | undefined> {
  const key = (name: string) => projectFolderKey(name, scope.platform)
  const exact = new Set([scope.environment, ...scope.worktrees].map((path) => key(projectFolderName(path))))
  const nested = key(projectFolderName(scope.environment) + CLAUDE_WORKTREES)
  const wanted = (name: string) => exact.has(key(name)) || key(name).startsWith(nested)
  const entries = await readdir(projects, { withFileTypes: true }).catch(() => undefined)
  return entries
    ?.filter((entry) => entry.isDirectory() && wanted(entry.name))
    .map((entry) => join(projects, entry.name))
    .sort()
}

/** Die Dateien je Session. Liegt eine Session in zwei Projektordnern, gilt der erste. */
async function sessionFiles(places: readonly AccountProjects[]): Promise<Map<SessionId, SessionFiles>> {
  const found = new Map<SessionId, SessionFiles>()
  const filesOf = (id: SessionId): SessionFiles => {
    const known = found.get(id) ?? { subagents: new Map<string, string>() }
    found.set(id, known)
    return known
  }
  for (const { folders = [], localId } of places) {
    for (const folder of folders) await addFolder(folder, (id) => filesOf(localId(id)))
  }
  return found
}

async function addFolder(folder: string, filesOf: (id: SessionId) => SessionFiles): Promise<void> {
  for (const entry of await readdir(folder, { withFileTypes: true }).catch(() => [])) {
    const id = sessionIdFrom(entry.name.replace(/\.jsonl$/, ''))
    if (!id) continue
    if (entry.isFile() && entry.name.endsWith('.jsonl')) filesOf(id).main ??= join(folder, entry.name)
    else if (entry.isDirectory()) await addSubagents(join(folder, entry.name, 'subagents'), id, filesOf)
  }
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
    const appended = before !== undefined && (await continues(handle, before, identity, size))
    // Nichts angehängt: Der alte Stand bleibt, ohne Kopie und ohne Lesen.
    if (appended && size === before.mark.size) return before
    read = appended ? structuredClone(before) : undefined
    if (!read) {
      forget(before, context)
      read = { mark: { path, identity, size: 0, offset: 0, head: '', headBytes: 0 }, usage: emptyFileUsage() }
    }
    const { usage } = read
    const offset = await takeLines(handle, read.mark.offset, size, (text) => takeUsageLines(usage, text, context))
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

/**
 * Gibt die ganzen Zeilen ab `start` an `take` und liefert die Stelle, bis zu der gelesen ist. Zeilen, die `take`
 * zurückhält (die Kopie einer Abzweigung, `fork-copies.ts`), kommen vor das nächste Stück und gelten als ungelesen.
 */
async function takeLines(
  handle: FileHandle,
  start: number,
  size: number,
  take: (text: string) => string
): Promise<number> {
  let held = ''
  const end = await readWholeLines(handle, start, size, (text) => {
    held = take(held + text)
  })
  return end - Buffer.byteLength(held)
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
