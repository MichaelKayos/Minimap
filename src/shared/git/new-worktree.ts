/**
 * Ein neuer Worktree (worktree-management/04, Spec „Anlegen und Ort“,
 * „Besitzer“, „Start“): wofür er angelegt wird, Name und Branch nach dem
 * Besitzer (Q8) mit eindeutigem Zusatz, der Ort neben dem Ordner (Q20), die
 * Basis (Q14), die Warnung und ob die Datei des Tickets mitkommt (Q15), und
 * das Wort, warum die Auswahl aus ist. Reine Funktionen; Fälle in
 * `fixtures/git/new-worktree.json`.
 */
import { ticketLocation } from '../workflow/markdown'
import type { PathPlatform } from '../path-containment'
import type { GitAvailability } from './git-availability'
import { isSafeRefName } from './ref-name'
import type { WorktreeOwner } from './worktrees'

/** Wofür ein neuer Worktree entsteht; beim Ticket mit dem Dateinamen ohne `.md` als Slug. */
export type WorktreePurpose =
  | { kind: 'ticket'; feature: string; number: string; slug: string }
  | { kind: 'feature'; feature: string }
  | { kind: 'none' }

/** Der Ordnername des Worktrees und sein neuer Branch. */
export interface WorktreeNames {
  name: string
  branch: string
}

/** Die Wahl im Dialog: kein Worktree, ein neuer oder ein vorhandener. */
export type WorktreeChoiceKind = 'none' | 'new' | 'existing'

/**
 * Warum sich kein Worktree wählen lässt, als Wort: `not-main`, wenn die
 * Umgebung ein Unterordner des Repos oder selbst ein Worktree ist.
 */
export const WORKTREE_UNAVAILABLE = ['no-git', 'git-too-old', 'no-repo', 'no-commits', 'not-main'] as const

export type WorktreeUnavailable = (typeof WORKTREE_UNAVAILABLE)[number]

const PREFIX = 'minimap/'
/** So viele Zusätze versucht Minimap, bevor es aufgibt. */
const MAX_SUFFIX = 99

/** Ein Teil eines Branch- oder Ordnernamens: klein, ohne Umlaute, sonst nur Ziffern, Buchstaben und `-`. */
function slugOf(text: string): string {
  return text
    .toLowerCase()
    .replaceAll('ß', 'ss')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Aus dem Pfad des Tickets (relativ zur Umgebung): Ticket, sonst keiner. Features kommen mit worktree-management/05. */
export function worktreePurpose(ticketPath: string | undefined): WorktreePurpose {
  const found = ticketPath === undefined ? undefined : ticketLocation(ticketPath)
  if (!found) return { kind: 'none' }
  return {
    kind: 'ticket',
    feature: found.feature,
    number: found.number,
    slug: slugOf(found.file.replace(/\.md$/i, ''))
  }
}

/** Der Besitzer, wie ihn das Gedächtnis hält (ohne Slug). */
export function worktreeOwnerOf(purpose: WorktreePurpose): WorktreeOwner {
  if (purpose.kind === 'ticket') return { kind: 'ticket', feature: purpose.feature, number: purpose.number }
  return purpose.kind === 'feature' ? { kind: 'feature', feature: purpose.feature } : { kind: 'none' }
}

/**
 * Name und Branch (Q8): Ticket `<feature>-<nn>` und `minimap/<feature>/<nn-slug>`,
 * Feature `<feature>` und `minimap/<feature>`, sonst `session-<kurz>` und
 * `minimap/session-<kurz>`.
 */
export function worktreeNames(purpose: WorktreePurpose, short: string): WorktreeNames {
  if (purpose.kind === 'ticket') {
    const feature = slugOf(purpose.feature)
    return { name: `${feature}-${purpose.number}`, branch: `${PREFIX}${feature}/${purpose.slug}` }
  }
  if (purpose.kind === 'feature') {
    const feature = slugOf(purpose.feature)
    return { name: feature, branch: `${PREFIX}${feature}` }
  }
  return { name: `session-${short}`, branch: `${PREFIX}session-${short}` }
}

/**
 * Sperrt ein vorhandener Branch diesen Namen? Git führt Branches als Dateien:
 * `a/b` und `a/b/c` gehen nicht zugleich. Ohne Groß und klein, wie das
 * Dateisystem unter Windows und macOS.
 */
function blocks(existing: string, wanted: string): boolean {
  const [a, b] = [existing.toLowerCase(), wanted.toLowerCase()]
  return a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`)
}

/**
 * Name und Branch, die es noch nicht gibt: sonst mit Zusatz `-2`, `-3` … an
 * beiden. `folders`: die Namen, die im Ort der Worktrees schon vergeben sind.
 * Nichts, wenn kein Zusatz hilft (ein Branch darüber sperrt jeden).
 */
export function uniqueWorktreeNames(
  names: WorktreeNames,
  taken: { branches: readonly string[]; folders: readonly string[] }
): WorktreeNames | undefined {
  const folders = new Set(taken.folders.map((folder) => folder.toLowerCase()))
  for (let attempt = 1; attempt <= MAX_SUFFIX; attempt++) {
    const suffix = attempt === 1 ? '' : `-${attempt}`
    const candidate = { name: names.name + suffix, branch: names.branch + suffix }
    const free =
      !folders.has(candidate.name.toLowerCase()) && !taken.branches.some((branch) => blocks(branch, candidate.branch))
    if (free) return candidate
  }
  return undefined
}

/**
 * Der Ort (Q20): neben dem Ordner unter `<Ordnername>.worktrees`, dort der
 * Worktree unter seinem Namen. Ab Werk; einstellbar wird er später. Nichts für
 * einen Ordner ohne Namen (Wurzel eines Laufwerks).
 */
export function worktreeLocation(
  environmentPath: string,
  name: string,
  platform: PathPlatform
): { folder: string; path: string } | undefined {
  const separator = platform === 'win32' ? '\\' : '/'
  const trimmed = environmentPath.replace(platform === 'win32' ? /[\\/]+$/ : /\/+$/, '')
  const base = trimmed.split(platform === 'win32' ? /[\\/]/ : '/').at(-1) ?? ''
  if (base === '' || base.endsWith(':')) return undefined
  const folder = `${trimmed}.worktrees`
  return { folder, path: `${folder}${separator}${name}` }
}

const HEADS = 'refs/heads/'

/** Die lokalen Branches aus `git for-each-ref --format=%(refname) refs/heads`, ohne Namen, die `git` als Option läse. */
export function branchesOf(stdout: string): string[] {
  return stdout
    .split(/\r?\n/)
    .filter((line) => line.startsWith(HEADS))
    .map((line) => line.slice(HEADS.length))
    .filter(isSafeRefName)
}

/**
 * Die Basis (Q14): der ausgecheckte Branch des Hauptordners, ohne Branch der
 * Commit von `HEAD`; zur Wahl stehen sie zuerst, dann die übrigen Branches.
 */
export function worktreeBases(
  current: string | null,
  head: string | null,
  branches: readonly string[]
): { base?: string; bases: string[] } {
  const base = current ?? head ?? undefined
  if (base === undefined) return { bases: [...branches] }
  return { base, bases: [base, ...branches.filter((branch) => branch !== base)] }
}

/** Warnt der Dialog „Ungespeicherte Änderungen bleiben im Hauptordner“ (Q15)? */
export function showsDirtyWarning(choice: WorktreeChoiceKind, changes: number | null): boolean {
  return choice !== 'none' && changes !== null && changes > 0
}

/** Leerzeichen vor dem Pfad je Art eines Eintrags von `status --porcelain=v2`. */
const FIELDS_BEFORE_PATH: Partial<Record<string, number>> = { '1': 8, '2': 9, u: 10, '?': 1 }

/** Der Pfad eines Eintrags; Pfade können Leerzeichen enthalten. */
function pathOf(record: string): string | undefined {
  const fields = FIELDS_BEFORE_PATH[record.slice(0, 1)]
  if (fields === undefined || record[1] !== ' ') return undefined
  return record.split(' ').slice(fields).join(' ')
}

/**
 * Ist die Datei des Tickets neu oder geändert und nicht committet (Q15)? Aus
 * `git status --porcelain=v2 --branch -z` im Hauptordner; ein neuer Ordner
 * steht dort nur als `? ordner/`. Ignorierte Einträge zählen nicht. Ohne
 * lesbare Ausgabe: nein, Minimap kopiert dann nichts.
 */
export function ticketNeedsCopy(status: string, ticketPath: string): boolean {
  if (!status.startsWith('# branch.')) return false
  const records = status.split('\0')
  for (let index = 0; index < records.length; index++) {
    const record = records[index]!
    const path = pathOf(record)
    // Mit `-z` folgt bei Umbenennung und Kopie der alte Pfad als eigener Eintrag.
    if (record.startsWith('2 ')) index++
    if (path === undefined) continue
    if (path === ticketPath || (path.endsWith('/') && ticketPath.startsWith(path))) return true
  }
  return false
}

/** Das Wort, warum sich kein Worktree wählen lässt; nichts, wenn Git taugt. */
export function worktreeUnavailable(availability: GitAvailability | 'not-main'): WorktreeUnavailable | undefined {
  const words: Record<GitAvailability | 'not-main', WorktreeUnavailable | undefined> = {
    present: undefined,
    missing: 'no-git',
    'too-old': 'git-too-old',
    'no-repo': 'no-repo',
    'no-commits': 'no-commits',
    'not-main': 'not-main'
  }
  return words[availability]
}
