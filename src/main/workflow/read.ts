/**
 * Liest Features und Tickets aus dem Basisordner der Umgebung
 * (.scratch/workflow-board/issues/02-markdown-tracker-einlesen.md). Gelesen wird
 * nur, was nach dem Auflösen von Verweisen in der Umgebung liegt.
 */
import { constants } from 'node:fs'
import { open, readdir, stat, type FileHandle } from 'node:fs/promises'
import { featureInfo, ISSUE_FILE, readTicket } from '../../shared/workflow/markdown'
import type { Feature, RootProblem, Ticket, WorkflowSnapshot } from '../../shared/workflow/model'
import { joinPath, relativePath } from '../../shared/workflow/paths'
import { environmentFiles as files, sha256OfText } from '../adapters/node-files/text-files'

/** Größer ist kein Ticket, das ein Mensch pflegt. */
const MAX_TICKET_BYTES = 1_000_000
/** So viele Tickets liest die App je Feature höchstens. */
const MAX_TICKETS = 2_000
/** Und so viele Features. */
const MAX_FEATURES = 500
/** So viele Tickets liest die App zugleich, damit große Features nicht an die Grenze offener Dateien stoßen. */
const PARALLEL_READS = 32

/** Der Text einer Datei, wenn sie eine normale Datei aus UTF-8 ist. */
export async function readText(target: string): Promise<string | undefined> {
  let file: FileHandle | undefined
  try {
    file = await open(target, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0))
    const stats = await file.stat()
    if (!stats.isFile() || stats.size > MAX_TICKET_BYTES) return undefined
    const bytes = await file.readFile()
    if (bytes.includes(0)) return undefined
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
  } catch {
    return undefined
  } finally {
    await file?.close()
  }
}

/** Ob es die Datei gibt (`missing` sonst), und ihr Text, wenn er lesbar ist. */
async function readEntryText(environmentPath: string, entry: string): Promise<{ text?: string | undefined; missing: boolean }> {
  const found = await files.resolveEntry(environmentPath, entry)
  if (!found?.target) return { missing: !found }
  return { text: await readText(found.target), missing: false }
}

/**
 * Der Basisordner auf der Platte, oder warum es ihn nicht gibt. Aufgelöst wie
 * jeder Eintrag (`EnvironmentFiles.resolve`): Auch ein Verweis in einem Ordner
 * des Pfads darf nicht nach draußen führen.
 */
export async function resolveRoot(
  environmentPath: string,
  root: string
): Promise<{ path: string } | { problem: RootProblem }> {
  const relative = relativePath(root)
  if (relative === undefined) return { problem: 'invalid' }
  const found = await files.resolve(environmentPath, relative)
  switch (found.kind) {
    case 'outside':
      return { problem: 'outside' }
    case 'absent':
      return { problem: 'missing' }
    case 'unreachable':
      return { problem: found.code === 'ENOENT' ? 'missing' : 'unreadable' }
    case 'link':
      return { problem: found.to === 'outside' ? 'outside' : 'missing' }
    case 'entry': {
      const stats = await stat(found.target).catch(() => undefined)
      if (!stats) return { problem: 'unreadable' }
      return stats.isDirectory() ? { path: found.target } : { problem: 'not-folder' }
    }
  }
}

/** Unterordner und Dateien eines Ordners, ohne versteckte Einträge. */
async function entriesOf(folder: string): Promise<{ folders: string[]; files: string[] } | undefined> {
  try {
    const entries = await readdir(folder, { withFileTypes: true })
    const visible = entries.filter(({ name }) => !name.startsWith('.'))
    return {
      // Verweise prüft `files.resolveEntry` beim Lesen der Dateien darin.
      folders: visible.filter((entry) => entry.isDirectory() || entry.isSymbolicLink()).map(({ name }) => name).sort(),
      files: visible.filter((entry) => entry.isFile() || entry.isSymbolicLink()).map(({ name }) => name).sort()
    }
  } catch {
    return undefined
  }
}

/** Liest ein Feature in `snapshot`. Ein Ordner ohne `spec.md`, `map.md` und `issues/` ist keines. */
async function readFeature(
  environmentPath: string,
  root: string,
  id: string,
  snapshot: WorkflowSnapshot
): Promise<void> {
  const folder = joinPath(root, id)
  const contents = await featureContents(environmentPath, folder)
  if (!contents) return
  const { hasSpec, hasMap, issueEntries } = contents
  const spec = hasSpec ? await readSpec(environmentPath, folder, snapshot) : undefined
  const feature: Feature = {
    id, path: folder, ...featureInfo(id, spec), hasSpec, hasMap, hasIssues: !!issueEntries,
    specHash: spec === undefined ? '' : sha256OfText(spec)
  }
  snapshot.features.push(feature)
  await readTickets(environmentPath, folder, issueEntries?.files ?? [], snapshot)
}

/** Was im Feature-Ordner liegt; `undefined`, wenn er kein Feature ist (ohne `spec.md`, `map.md` und `issues/`) oder sich nicht lesen lässt. */
async function featureContents(
  environmentPath: string,
  folder: string
): Promise<{ hasSpec: boolean; hasMap: boolean; issueEntries: { files: string[] } | undefined } | undefined> {
  const found = await files.resolveEntry(environmentPath, folder)
  const entries = found?.target ? await entriesOf(found.target) : undefined
  if (!entries) return undefined
  const issues = entries.folders.includes('issues') ? await files.resolveEntry(environmentPath, joinPath(folder, 'issues')) : undefined
  const issueEntries = issues?.target ? await entriesOf(issues.target) : undefined
  const hasSpec = entries.files.includes('spec.md')
  const hasMap = entries.files.includes('map.md')
  if (!hasSpec && !hasMap && !issueEntries) return undefined
  return { hasSpec, hasMap, issueEntries }
}

/** Der Text von `spec.md`; ist sie nicht lesbar, steht sie in `snapshot.unreadable`. */
async function readSpec(environmentPath: string, folder: string, snapshot: WorkflowSnapshot): Promise<string | undefined> {
  const { text } = await readEntryText(environmentPath, joinPath(folder, 'spec.md'))
  if (text === undefined) snapshot.unreadable.push(joinPath(folder, 'spec.md'))
  return text
}

/** Liest die Tickets in `issues/`, je `PARALLEL_READS` zugleich, in `snapshot`; unlesbare stehen mit Pfad in `unreadable`. */
async function readTickets(environmentPath: string, folder: string, names: readonly string[], snapshot: WorkflowSnapshot): Promise<void> {
  const files = names.filter((name) => ISSUE_FILE.test(name)).slice(0, MAX_TICKETS)
  const tickets: (Ticket | string)[] = []
  for (let next = 0; next < files.length; next += PARALLEL_READS) {
    tickets.push(...await Promise.all(files.slice(next, next + PARALLEL_READS).map(async (name): Promise<Ticket | string> => {
      const path = joinPath(folder, 'issues', name)
      const { text } = await readEntryText(environmentPath, path)
      return (text === undefined ? undefined : readTicket(path, text, sha256OfText(text))) ?? path
    })))
  }
  for (const ticket of tickets) {
    if (typeof ticket === 'string') snapshot.unreadable.push(ticket)
    else snapshot.tickets.push(ticket)
  }
}

/** Alle Features unter `root`, mit ihren Tickets. Ein Fehler betrifft nur seine Datei. */
export async function readWorkflow(environmentPath: string, root: string): Promise<WorkflowSnapshot> {
  const snapshot: WorkflowSnapshot = { root, features: [], tickets: [], unreadable: [] }
  const resolved = await resolveRoot(environmentPath, root)
  if ('problem' in resolved) return { ...snapshot, problem: resolved.problem }
  const relative = relativePath(root)!
  const entries = await entriesOf(resolved.path)
  if (!entries) return { ...snapshot, problem: 'unreadable' }
  for (const id of entries.folders.slice(0, MAX_FEATURES)) {
    await readFeature(environmentPath, relative, id, snapshot)
  }
  return { ...snapshot, root: relative }
}
