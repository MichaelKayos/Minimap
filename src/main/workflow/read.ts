/**
 * Liest Features und Tickets aus dem Basisordner der Umgebung
 * (.scratch/workflow-board/issues/02-markdown-tracker-einlesen.md). Gelesen wird
 * nur, was nach dem Auflösen von Verweisen in der Umgebung liegt.
 */
import { featureInfo, ISSUE_FILE, readTicket } from '../../shared/workflow/markdown'
import type { Feature, RootProblem, Ticket, WorkflowSnapshot } from '../../shared/workflow/model'
import { joinPath, relativePath } from '../../shared/workflow/paths'
import type { TextVersion } from '../ports/environment-files'
import { environmentFilesPort } from '../environment-files'

/** Größer ist kein Ticket, das ein Mensch pflegt. */
const MAX_TICKET_BYTES = 1_000_000
/** So viele Tickets liest die App je Feature höchstens. */
const MAX_TICKETS = 2_000
/** Und so viele Features. */
const MAX_FEATURES = 500
/** So viele Tickets liest die App zugleich, damit große Features nicht an die Grenze offener Dateien stoßen. */
const PARALLEL_READS = 32

/** Der Text eines Eintrags und seine Version, wenn er eine normale Datei aus UTF-8 bis `MAX_TICKET_BYTES` ist. */
async function readEntryText(environmentPath: string, entry: string): Promise<TextVersion | undefined> {
  const read = await environmentFilesPort().readText(environmentPath, entry, { maxBytes: MAX_TICKET_BYTES })
  return 'text' in read ? read : undefined
}

/**
 * Der Basisordner, relativ zur Umgebung, oder warum es ihn nicht gibt.
 * Aufgelöst wie jeder Eintrag: Auch ein Verweis in einem Ordner des Pfads darf
 * nicht nach draußen führen.
 */
export async function checkRoot(environmentPath: string, root: string): Promise<{ root: string } | { problem: RootProblem }> {
  const relative = relativePath(root)
  if (relative === undefined) return { problem: 'invalid' }
  const kind = await environmentFilesPort().kind(environmentPath, relative)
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
export async function resolveRoot(environmentPath: string, root: string): Promise<{ path: string } | { problem: RootProblem }> {
  const checked = await checkRoot(environmentPath, root)
  if ('problem' in checked) return checked
  const found = await environmentFilesPort().resolve(environmentPath, checked.root)
  return found.kind === 'entry' ? { path: found.target } : { problem: 'missing' }
}

/** Unterordner und Dateien eines Ordners, ohne versteckte Einträge. */
async function entriesOf(environmentPath: string, folder: string): Promise<{ folders: string[]; files: string[] } | undefined> {
  const entries = await environmentFilesPort().list(environmentPath, folder)
  if (!Array.isArray(entries)) return undefined
  const visible = entries.filter(({ name }) => !name.startsWith('.'))
  return {
    // Verweise prüft der Port beim Lesen der Dateien darin.
    folders: visible.filter(({ kind }) => kind === 'folder' || kind === 'link').map(({ name }) => name).sort(),
    files: visible.filter(({ kind }) => kind === 'file' || kind === 'link').map(({ name }) => name).sort()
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
    id, path: folder, ...featureInfo(id, spec?.text), hasSpec, hasMap, hasIssues: !!issueEntries,
    specHash: spec?.version ?? ''
  }
  snapshot.features.push(feature)
  await readTickets(environmentPath, folder, issueEntries?.files ?? [], snapshot)
}

/** Was im Feature-Ordner liegt; `undefined`, wenn er kein Feature ist (ohne `spec.md`, `map.md` und `issues/`) oder sich nicht lesen lässt. */
async function featureContents(
  environmentPath: string,
  folder: string
): Promise<{ hasSpec: boolean; hasMap: boolean; issueEntries: { files: string[] } | undefined } | undefined> {
  const entries = await entriesOf(environmentPath, folder)
  if (!entries) return undefined
  const issueEntries = entries.folders.includes('issues') ? await entriesOf(environmentPath, joinPath(folder, 'issues')) : undefined
  const hasSpec = entries.files.includes('spec.md')
  const hasMap = entries.files.includes('map.md')
  if (!hasSpec && !hasMap && !issueEntries) return undefined
  return { hasSpec, hasMap, issueEntries }
}

/** Der Text von `spec.md`; ist sie nicht lesbar, steht sie in `snapshot.unreadable`. */
async function readSpec(environmentPath: string, folder: string, snapshot: WorkflowSnapshot): Promise<TextVersion | undefined> {
  const spec = await readEntryText(environmentPath, joinPath(folder, 'spec.md'))
  if (spec === undefined) snapshot.unreadable.push(joinPath(folder, 'spec.md'))
  return spec
}

/** Liest die Tickets in `issues/`, je `PARALLEL_READS` zugleich, in `snapshot`; unlesbare stehen mit Pfad in `unreadable`. */
async function readTickets(environmentPath: string, folder: string, names: readonly string[], snapshot: WorkflowSnapshot): Promise<void> {
  const files = names.filter((name) => ISSUE_FILE.test(name)).slice(0, MAX_TICKETS)
  const tickets: (Ticket | string)[] = []
  for (let next = 0; next < files.length; next += PARALLEL_READS) {
    tickets.push(...await Promise.all(files.slice(next, next + PARALLEL_READS).map(async (name): Promise<Ticket | string> => {
      const path = joinPath(folder, 'issues', name)
      const read = await readEntryText(environmentPath, path)
      return (read && readTicket(path, read.text, read.version)) ?? path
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
  const checked = await checkRoot(environmentPath, root)
  if ('problem' in checked) return { ...snapshot, problem: checked.problem }
  const entries = await entriesOf(environmentPath, checked.root)
  if (!entries) return { ...snapshot, problem: 'unreadable' }
  for (const id of entries.folders.slice(0, MAX_FEATURES)) {
    await readFeature(environmentPath, checked.root, id, snapshot)
  }
  return { ...snapshot, root: checked.root }
}
