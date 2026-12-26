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
  | { kind: 'package'; title: string }
  | { kind: 'none' }

/** Der Ordnername des Worktrees und sein neuer Branch. */
interface WorktreeNames {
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
export function slugOf(text: string): string {
  return text
    .toLowerCase()
    .replaceAll('ß', 'ss')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Ein Feature taugt als Besitzer: ein Ordnername ohne Pfad, aus dem ein Name wird. */
const isFeatureName = (feature: string): boolean => !/[\\/]/.test(feature) && feature !== '..' && slugOf(feature) !== ''

/**
 * Aus dem Pfad des Tickets (relativ zur Umgebung) das Ticket, sonst aus dem
 * Ordnernamen des Features das Feature (worktree-management/05), sonst keiner.
 */
export function worktreePurpose(ticketPath: string | undefined, feature?: string): WorktreePurpose {
  const found = ticketPath === undefined ? undefined : ticketLocation(ticketPath)
  if (!found) return feature !== undefined && isFeatureName(feature) ? { kind: 'feature', feature } : { kind: 'none' }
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
 * Name und Branch (Q8, Q33): Ticket `<feature>-<nn>` und `minimap/<feature>/<nn-slug>`,
 * Feature `<feature>` und `minimap/<feature>/feature`, sonst `session-<kurz>` und
 * `minimap/session-<kurz>`. Ein Feature-Branch liegt neben denen seiner
 * Tickets: Git erlaubt keinen Branch, der zugleich Ordner anderer ist.
 */
export function worktreeNames(purpose: WorktreePurpose, short: string): WorktreeNames {
  if (purpose.kind === 'ticket') {
    const feature = slugOf(purpose.feature)
    return { name: `${feature}-${purpose.number}`, branch: `${PREFIX}${feature}/${purpose.slug}` }
  }
  if (purpose.kind === 'feature') {
    const feature = slugOf(purpose.feature)
    return { name: feature, branch: `${PREFIX}${feature}/feature` }
  }
  if (purpose.kind === 'package') {
    const slug = slugOf(purpose.title).slice(0, 40).replace(/-+$/, '')
    const name = slug ? slug + '-' + short : short
    return { name: 'package-' + name, branch: PREFIX + 'package-' + name }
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
 * Ein absoluter Ort ohne `.` und `..`: unter Windows mit Laufwerk (`D:\wt`),
 * sonst ab `/`. Freigaben (`\\server`) nur ohne `..`. Nichts, wenn er nicht absolut ist.
 */
function absoluteFolder(path: string, platform: PathPlatform): string | undefined {
  if (platform !== 'win32') return path.startsWith('/') ? resolveIn('', path, platform) : undefined
  if (/^[a-z]:[\\/]/i.test(path)) return resolveIn(path.slice(0, 2), path.slice(2), platform)
  if (!/^[\\/]{2}[^\\/]/.test(path)) return undefined
  return path.split(/[\\/]/).includes('..') ? undefined : path.replace(/[\\/]+$/, '')
}

/**
 * `relative` an `folder` angehängt, mit `.` und `..` aufgelöst. Nichts, wenn
 * `..` über die Wurzel hinausführt.
 */
function resolveIn(folder: string, relative: string, platform: PathPlatform): string | undefined {
  const separator = platform === 'win32' ? '\\' : '/'
  const parts = folder.split(platform === 'win32' ? /[\\/]/ : '/')
  const root = parts.shift() ?? ''
  for (const part of relative.split(platform === 'win32' ? /[\\/]/ : '/')) {
    if (part === '' || part === '.') continue
    if (part !== '..') parts.push(part)
    else if (parts.pop() === undefined) return undefined
  }
  return [root, ...parts].join(separator)
}

/**
 * Der Ort (Q20): ab Werk neben dem Ordner unter `<Ordnername>.worktrees`, dort
 * der Worktree unter seinem Namen. `location`: der Ort aus „Workflow
 * konfigurieren“ (worktree-management/05), absolut oder relativ zum Ordner;
 * leer gilt ab Werk. Nichts für einen Ordner ohne Namen (Wurzel eines
 * Laufwerks), einen Ort über die Wurzel hinaus oder den Ordner selbst.
 */
export function worktreeLocation(
  environmentPath: string,
  name: string,
  platform: PathPlatform,
  location?: string
): { folder: string; path: string } | undefined {
  const separator = platform === 'win32' ? '\\' : '/'
  const trailing = platform === 'win32' ? /[\\/]+$/ : /\/+$/
  const trimmed = environmentPath.replace(trailing, '')
  const base = trimmed.split(platform === 'win32' ? /[\\/]/ : '/').at(-1) ?? ''
  if (base === '' || base.endsWith(':')) return undefined
  const wanted = location?.trim() ?? ''
  const absolute = platform === 'win32' ? /^([a-z]:)?[\\/]/i.test(wanted) : wanted.startsWith('/')
  const folder =
    wanted === ''
      ? `${trimmed}.worktrees`
      : absolute
        ? absoluteFolder(wanted, platform)
        : resolveIn(trimmed, wanted, platform)
  if (folder === undefined || folder === trimmed) return undefined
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
 * `main`: ein gewünschter Hauptbranch, der ihm vorgeht (remote-control/20).
 */
export function worktreeBases(
  current: string | null,
  head: string | null,
  branches: readonly string[],
  main?: string
): { base?: string; bases: string[] } {
  const base = main ?? current ?? head ?? undefined
  if (base === undefined) return { bases: [...branches] }
  return { base, bases: [base, ...branches.filter((branch) => branch !== base)] }
}

/** Warnt der Dialog „Offene Änderungen bleiben im Hauptordner“ (Q15)? */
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
