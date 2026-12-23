/**
 * Liest Features und Tickets aus dem Basisordner der Umgebung
 * (.scratch/workflow-board/issues/02-markdown-tracker-einlesen.md). Gelesen wird
 * nur, was nach dem Auflösen von Verweisen in der Umgebung liegt.
 */
import { type AbsolutePath, childEntry, type EntryPath } from '../../shared/brands'
import { featureInfo, ISSUE_FILE, readTicket } from '../../shared/workflow/markdown'
import { readIdea, type ProjectIdea } from '../../shared/workflow/project-ideas'
import type { Feature, RootProblem, Ticket, WorkflowSnapshot } from '../../shared/workflow/model'
import { relativePath } from '../../shared/workflow/paths'
import { featureShape, visibleEntries } from '../../shared/workflow/write-plan'
import type { EnvironmentFiles, TextVersion } from '../ports/environment-files'

/** Größer ist kein Ticket, das ein Mensch pflegt. */
const MAX_TICKET_BYTES = 1_000_000
/** So viele Tickets liest die App je Feature höchstens. */
const MAX_TICKETS = 2_000
/** Und so viele Features. */
const MAX_FEATURES = 500
/** So viele Tickets liest die App zugleich, damit große Features nicht an die Grenze offener Dateien stoßen. */
const PARALLEL_READS = 32

/**
 * Was eine Lesung eines Basisordners ergeben hat, je Pfad unter dem Stempel
 * der Auflistung (workflow-board/54): Eine Datei mit demselben Stempel wird nicht
 * noch einmal gelesen und geparst. Ohne Stempel (Verweis, eben erst geändert)
 * gibt es keinen Eintrag. Jede Lesung baut ihren Stand neu aus dem, was dabei
 * vorkam: Gelöschtes fällt heraus, der Speicher bleibt so groß wie das Board.
 */
interface Memo {
  tickets: Map<string, { stamp: string; ticket: Ticket }>
  specs: Map<string, { stamp: string; spec: TextVersion }>
}

const newMemo = (): Memo => ({ tickets: new Map(), specs: new Map() })

/**
 * So viele Basisordner (je Umgebung oder Worktree und Wurzel) halten ihren Stand; der am längsten nicht
 * gelesene fällt heraus. Ein Fenster liest den Hauptordner und jeden aktiven Worktree (worktree-management/12).
 */
const MAX_REMEMBERED = 32

/**
 * Der Stand der letzten Lesung und der, der bei dieser entsteht. `worktree`: Der Basisordner liegt in
 * diesem Worktree; seine Tickets tragen ihn (worktree-management/12), auch im Gedächtnis.
 */
interface Remembering {
  before: Memo
  after: Memo
  worktree: string | undefined
}

/** Der Text eines Eintrags und seine Version, wenn er eine normale Datei aus UTF-8 bis `MAX_TICKET_BYTES` ist. */
async function readEntryText(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  entry: EntryPath
): Promise<TextVersion | undefined> {
  const read = await files.readText(environmentPath, entry, { maxBytes: MAX_TICKET_BYTES })
  return 'text' in read ? read : undefined
}

/**
 * Der Basisordner, relativ zur Umgebung, oder warum es ihn nicht gibt.
 * Aufgelöst wie jeder Eintrag: Auch ein Verweis in einem Ordner des Pfads darf
 * nicht nach draußen führen.
 */
export async function checkRoot(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  root: string
): Promise<{ root: EntryPath } | { problem: RootProblem }> {
  const relative = relativePath(root)
  if (relative === undefined) return { problem: 'invalid' }
  const kind = await files.kind(environmentPath, relative)
  if (typeof kind === 'string') return kind === 'folder' ? { root: relative } : { problem: 'not-folder' }
  switch (kind.reason) {
    case 'outside':
    case 'missing':
      return { problem: kind.reason }
    case 'not-a-file':
    case 'too-large':
    case 'not-text':
    case 'locked':
    case 'changed':
    case 'exists':
    case 'denied':
    case 'no-space':
    case 'read-only':
    case 'failed':
      return { problem: 'unreadable' }
  }
}

/** Der Basisordner auf der Platte, für den Wächter, oder warum es ihn nicht gibt (`checkRoot`). */
export async function resolveRoot(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  root: string
): Promise<{ path: string } | { problem: RootProblem }> {
  const checked = await checkRoot(files, environmentPath, root)
  if ('problem' in checked) return checked
  const found = await files.resolve(environmentPath, checked.root)
  return found.kind === 'entry' ? { path: found.target } : { problem: 'missing' }
}

/** Unterordner und Dateien eines Ordners, ohne versteckte Einträge, mit den Stempeln der Dateien (ein Auflösen des Ordners). */
async function entriesOf(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  folder: EntryPath
): Promise<{ folders: string[]; files: string[]; stamps: ReadonlyMap<string, string> } | undefined> {
  const entries = await files.list(environmentPath, folder, { stamps: true })
  if (!Array.isArray(entries)) return undefined
  const stamps = new Map<string, string>()
  for (const { name, stamp } of entries) if (stamp !== undefined) stamps.set(name, stamp)
  return { ...visibleEntries(entries), stamps }
}

/** Liest ein Feature in `snapshot`. Ein Ordner ohne `spec.md`, `map.md` und `issues/` ist keines. */
async function readFeature(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  root: EntryPath,
  id: string,
  snapshot: WorkflowSnapshot,
  memo: Remembering
): Promise<void> {
  const folder = childEntry(root, id)
  if (folder === undefined) return
  const contents = await featureContents(files, environmentPath, folder)
  if (!contents) return
  const { entries, hasSpec, hasMap, issueEntries } = contents
  const spec = hasSpec ? await readSpec(files, environmentPath, folder, entries.stamps, snapshot, memo) : undefined
  const feature: Feature = {
    id,
    path: folder,
    ...featureInfo(id, spec?.text),
    hasSpec,
    hasMap,
    hasIssues: !!issueEntries,
    specHash: spec?.version ?? ''
  }
  snapshot.features.push(feature)
  await readTickets(files, environmentPath, folder, issueEntries, snapshot, memo)
}

type Entries = NonNullable<Awaited<ReturnType<typeof entriesOf>>>

/** Was im Feature-Ordner liegt; `undefined`, wenn er kein Feature ist (ohne `spec.md`, `map.md` und `issues/`) oder sich nicht lesen lässt. */
async function featureContents(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  folder: EntryPath
): Promise<{ entries: Entries; hasSpec: boolean; hasMap: boolean; issueEntries: Entries | undefined } | undefined> {
  const entries = await entriesOf(files, environmentPath, folder)
  if (!entries) return undefined
  const issueEntries = entries.folders.includes('issues')
    ? await entriesOf(files, environmentPath, childEntry(folder, 'issues'))
    : undefined
  const shape = featureShape(entries, issueEntries)
  return shape && { entries, hasSpec: shape.hasSpec, hasMap: shape.hasMap, issueEntries }
}

/** Der Text von `spec.md`, aus dem Gedächtnis bei gleichem Stempel; ist sie nicht lesbar, steht sie in `snapshot.unreadable`. */
async function readSpec(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  folder: EntryPath,
  stamps: ReadonlyMap<string, string>,
  snapshot: WorkflowSnapshot,
  { before, after }: Remembering
): Promise<TextVersion | undefined> {
  const path = childEntry(folder, 'spec.md')
  const stamp = stamps.get('spec.md')
  const known = before.specs.get(path)
  const spec =
    stamp !== undefined && known?.stamp === stamp ? known.spec : await readEntryText(files, environmentPath, path)
  if (spec === undefined) snapshot.unreadable.push(path)
  else if (stamp !== undefined) after.specs.set(path, { stamp, spec })
  return spec
}

/** Liest die Tickets in `issues/`, je `PARALLEL_READS` zugleich, in `snapshot`; unlesbare stehen mit Pfad in `unreadable`. */
async function readTickets(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  folder: EntryPath,
  issueEntries: Entries | undefined,
  snapshot: WorkflowSnapshot,
  { before, after, worktree }: Remembering
): Promise<void> {
  const issueFiles = (issueEntries?.files ?? [])
    .filter((name) => ISSUE_FILE.test(name))
    .slice(0, MAX_TICKETS)
    .flatMap((name) => {
      const path = childEntry(folder, 'issues', name)
      return path === undefined ? [] : [{ name, path }]
    })
  const stamps = issueEntries?.stamps ?? new Map<string, string>()
  const tickets: (Ticket | string)[] = []
  for (let next = 0; next < issueFiles.length; next += PARALLEL_READS) {
    tickets.push(
      ...(await Promise.all(
        issueFiles.slice(next, next + PARALLEL_READS).map(async ({ name, path }): Promise<Ticket | string> => {
          const stamp = stamps.get(name)
          const known = before.tickets.get(path)
          if (stamp !== undefined && known?.stamp === stamp) {
            after.tickets.set(path, known)
            return known.ticket
          }
          const read = await readEntryText(files, environmentPath, path)
          const parsed = read && readTicket(path, read.text, read.version)
          if (!parsed) return path
          const ticket = worktree === undefined ? parsed : { ...parsed, worktree }
          if (stamp !== undefined) after.tickets.set(path, { stamp, ticket })
          return ticket
        })
      ))
    )
  }
  for (const ticket of tickets) {
    if (typeof ticket === 'string') snapshot.unreadable.push(ticket)
    else snapshot.tickets.push(ticket)
  }
}

/**
 * Liest alle Features unter `root` mit ihren Tickets (`createWorkflowReader`). Mit `worktree` ist
 * `environmentPath` der Ordner eines Worktrees, und jedes Ticket trägt ihn (worktree-management/12).
 */
export type ReadWorkflow = (
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  root: string,
  options?: { worktree?: boolean }
) => Promise<WorkflowSnapshot>

/**
 * Das Lesen des Boards mit seinem Gedächtnis (workflow-board/54). Das Gedächtnis gehört zu dem Leser, den der
 * Zusammenbau baut (architecture/94), nicht zum Modul. Ein Fehler betrifft nur seine Datei.
 */
export function createWorkflowReader(): ReadWorkflow {
  const remembered = new Map<string, Memo>()
  return async function readWorkflow(files, environmentPath, root, options = {}) {
    const snapshot: WorkflowSnapshot = { root, features: [], tickets: [], unreadable: [] }
    const checked = await checkRoot(files, environmentPath, root)
    if ('problem' in checked) return { ...snapshot, problem: checked.problem }
    const entries = await entriesOf(files, environmentPath, checked.root)
    if (!entries) return { ...snapshot, problem: 'unreadable' }
    const worktree = options.worktree ? environmentPath : undefined
    const key = `${environmentPath}\0${checked.root}${worktree === undefined ? '' : '\0worktree'}`
    const memo: Remembering = { before: remembered.get(key) ?? newMemo(), after: newMemo(), worktree }
    for (const id of entries.folders.filter((name) => name !== 'ideen').slice(0, MAX_FEATURES)) {
      await readFeature(files, environmentPath, checked.root, id, snapshot, memo)
    }
    // Das jüngste Lesen gilt; der Schlüssel rückt ans Ende der Reihenfolge.
    remembered.delete(key)
    remembered.set(key, memo.after)
    for (const old of [...remembered.keys()].slice(0, Math.max(0, remembered.size - MAX_REMEMBERED)))
      remembered.delete(old)
    return { ...snapshot, root: checked.root }
  }
}

/** Die Projektkarte folgt files.changed des Umgebungswächters. Je Nummer gewinnt
 * die erste lesbare Datei in stabiler Reihenfolge, unabhängig vom Lesetempo. */
export async function readProjectIdeas(files: EnvironmentFiles, environment: AbsolutePath, base = '.scratch') {
  const root = relativePath(base)
  const folder = root === undefined ? undefined : childEntry(root, 'ideen')
  const entries = folder && (await entriesOf(files, environment, folder))
  if (!folder || !entries) return { ideas: [] }
  const names = entries.files
    .filter((file) => /^\d{2,}-[^/\\]+\.md$/i.test(file))
    .sort()
    .slice(0, MAX_TICKETS)
  const found = new Map<string, ProjectIdea>()
  for (let offset = 0; offset < names.length; offset += PARALLEL_READS) {
    const batch = await Promise.all(
      names.slice(offset, offset + PARALLEL_READS).map(async (file) => {
        const path = childEntry(folder, file)
        const source = path && (await readEntryText(files, environment, path))
        return source ? readIdea('ideen/' + file.slice(0, file.indexOf('-')), source.text) : undefined
      })
    )
    for (const entry of batch) if (entry && !found.has(entry.id)) found.set(entry.id, entry)
  }
  return { ideas: [...found.values()] }
}
