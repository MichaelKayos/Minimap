/**
 * Was in einem Worktree passiert ist (worktree-management/16): die Commits des
 * Branches seit der Abzweigung, die dort committeten Dateien und was noch nicht
 * committet ist. Reine Funktionen über die rohe Ausgabe der Befehle aus ADR 0016;
 * Fälle in `fixtures/git/worktree-details.json`. Unlesbar heißt immer „nichts“
 * (`undefined`), nie „keine“.
 */
import type { GitAnswer } from './git-availability'

/** So viele Commits liest `git log` höchstens; wie viele es insgesamt sind, sagt `rev-list --count`. */
export const MAX_DETAIL_COMMITS = 100

/** So viele committete Dateien gehen höchstens an die Seite; die Zahl aller kommt mit. */
export const MAX_DETAIL_FILES = 500

/** Ein Commit des Branches, den die Basis nicht hat. `time` in Millisekunden. */
export interface BranchCommit {
  hash: string
  author: string
  time: number
  subject: string
}

/** Wie sich eine Datei geändert hat; ein Typwechsel zählt als geändert, eine Kopie als neu. */
export type FileChange = 'added' | 'modified' | 'deleted' | 'renamed'

export const FILE_CHANGES: readonly FileChange[] = ['added', 'modified', 'deleted', 'renamed']

/** Eine auf dem Branch seit der Abzweigung committete Datei; ohne Zeilen (`null`) ist sie binär. */
export interface CommittedFile {
  path: string
  /** Der alte Pfad bei Umbenennung und Kopie, sonst `null`. */
  from: string | null
  change: FileChange
  added: number | null
  deleted: number | null
}

/** Was mit einer nicht committeten Datei ist: geändert wie oben, nicht verfolgt oder im Konflikt. */
export type UncommittedChange = FileChange | 'untracked' | 'conflict'

export const UNCOMMITTED_CHANGES: readonly UncommittedChange[] = [...FILE_CHANGES, 'untracked', 'conflict']

/** Ob die Änderung vorgemerkt ist (`git add`): ganz, gar nicht oder teils. */
export type Staging = 'staged' | 'unstaged' | 'partly'

export const STAGINGS: readonly Staging[] = ['staged', 'unstaged', 'partly']

/** Eine nicht committete Datei; ein ganz neuer Ordner steht als `name/` da. */
export interface UncommittedFile {
  path: string
  from: string | null
  change: UncommittedChange
  staging: Staging
}

/** Was die Ansicht eines Worktrees zeigt. Jeder Teil ist `null`, wenn Git dazu nichts Lesbares sagte oder er nicht gilt. */
export interface WorktreeDetails {
  /** Der Commit von `HEAD`; `null` ohne Commit. */
  head: string | null
  /** Ein anderer als Minimap sperrt den Worktree (`worktree lock`). */
  locked: boolean
  /** Commits des Branches, die der Basis fehlen, und umgekehrt. */
  ahead: number | null
  behind: number | null
  /** Die neuesten Commits des Branches seit der Abzweigung, höchstens `MAX_DETAIL_COMMITS`. */
  commits: BranchCommit[] | null
  /** Die committeten Dateien, höchstens `MAX_DETAIL_FILES`; `fileCount` zählt alle. */
  files: CommittedFile[] | null
  fileCount: number
  uncommitted: UncommittedFile[] | null
}

/** Warum es keine Ansicht gibt: `unknown` kein Worktree der Umgebung, `git` Git sagte nichts Lesbares. */
export const WORKTREE_DETAILS_REASONS = ['unknown', 'git'] as const

export type WorktreeDetailsReason = (typeof WORKTREE_DETAILS_REASONS)[number]

/** Die Ausgabe eines gelungenen Laufs; sonst nichts. */
const stdoutOf = (run: GitAnswer): string | undefined =>
  'reason' in run || run.exitCode !== 0 ? undefined : run.stdout

const HASH = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/
const SECONDS = /^\d+$/

/** Felder je Commit im Format `%H%x00%an%x00%at%x00%s` (`git-cli.ts`). */
const COMMIT_FIELDS = 4

/**
 * Liest `git log -z --format=%H%x00%an%x00%at%x00%s`: Felder und Commits
 * enden je mit `\0`. Ein Betreff enthält weder `\0` noch einen Zeilenumbruch.
 */
export function commitLogOf(run: GitAnswer): BranchCommit[] | undefined {
  const stdout = stdoutOf(run)
  if (stdout === undefined) return undefined
  const fields = stdout.split('\0')
  // Das letzte `\0` lässt ein leeres Feld zurück.
  if (fields.length % COMMIT_FIELDS === 1 && fields.at(-1) === '') fields.pop()
  if (fields.length % COMMIT_FIELDS !== 0) return undefined
  const commits: BranchCommit[] = []
  for (let at = 0; at < fields.length; at += COMMIT_FIELDS) {
    const [hash, author, seconds, subject] = fields.slice(at, at + COMMIT_FIELDS) as [string, string, string, string]
    if (!HASH.test(hash) || !SECONDS.test(seconds)) return undefined
    commits.push({ hash, author, time: Number(seconds) * 1000, subject })
  }
  return commits
}

/** Die Art aus dem Buchstaben von `--raw` (Umbenennung und Kopie mit Ähnlichkeit, etwa `R100`). */
const RAW_CHANGES: Partial<Record<string, FileChange>> = {
  A: 'added',
  C: 'added',
  D: 'deleted',
  M: 'modified',
  T: 'modified',
  R: 'renamed'
}

/** Ein Eintrag aus `--raw`: Art und Pfade. */
interface RawEntry {
  path: string
  from: string | null
  change: FileChange
}

/** Ein Leser über die Felder einer Ausgabe mit `-z`. */
interface Fields {
  list: readonly string[]
  at: number
}

/**
 * Ein Eintrag aus `--raw -z`: `:<modi> <hashes> <Art>\0<Pfad>\0`, bei
 * Umbenennung und Kopie `<alt>\0<neu>\0`. `undefined`, wenn das Feld kein
 * solcher Eintrag ist (dann beginnt `--numstat`), `invalid`, wenn er nicht passt.
 */
function readRaw(fields: Fields): RawEntry | 'invalid' | undefined {
  const head = fields.list[fields.at]
  if (!head?.startsWith(':')) return undefined
  const letter = head.slice(head.lastIndexOf(' ') + 1, head.lastIndexOf(' ') + 2)
  const change = RAW_CHANGES[letter]
  const twoPaths = letter === 'R' || letter === 'C'
  const paths = fields.list.slice(fields.at + 1, fields.at + (twoPaths ? 3 : 2))
  fields.at += 1 + paths.length
  if (!change || paths.length !== (twoPaths ? 2 : 1)) return 'invalid'
  return twoPaths ? { path: paths[1]!, from: paths[0]!, change } : { path: paths[0]!, from: null, change }
}

const NUMSTAT = /^(\d+|-)\t(\d+|-)\t/

/** Ein Eintrag aus `--numstat -z`: `<plus>\t<minus>\t<Pfad>\0`, bei Umbenennung `<plus>\t<minus>\t\0<alt>\0<neu>\0`. */
function readNumstat(fields: Fields): { added: number | null; deleted: number | null } | undefined {
  const field = fields.list[fields.at]
  const counts = field === undefined ? null : NUMSTAT.exec(field)
  if (!field || !counts) return undefined
  fields.at += field.length === counts[0].length ? 3 : 1
  const count = (value: string) => (value === '-' ? null : Number(value))
  return { added: count(counts[1]!), deleted: count(counts[2]!) }
}

/**
 * Liest `git diff -z --raw --numstat`: erst je Datei ein Eintrag aus `--raw`,
 * dann in derselben Reihenfolge ihre Zeilen aus `--numstat` (`-` bei binären).
 */
export function changedFilesOf(run: GitAnswer): CommittedFile[] | undefined {
  const stdout = stdoutOf(run)
  if (stdout === undefined) return undefined
  const fields: Fields = { list: stdout.split('\0').slice(0, -1), at: 0 }
  const raw: RawEntry[] = []
  for (let entry = readRaw(fields); entry !== undefined; entry = readRaw(fields)) {
    if (entry === 'invalid') return undefined
    raw.push(entry)
  }
  const files: CommittedFile[] = []
  for (const entry of raw) {
    const lines = readNumstat(fields)
    if (!lines) return undefined
    files.push({ ...entry, ...lines })
  }
  return fields.at === fields.list.length ? files : undefined
}

/** Die Art aus einem Buchstaben von `--porcelain=v2` (`.` unverändert). */
const STATUS_CHANGES: Partial<Record<string, FileChange>> = {
  A: 'added',
  C: 'added',
  D: 'deleted',
  M: 'modified',
  T: 'modified',
  R: 'renamed'
}

/** Wie viele Angaben vor dem Pfad stehen, je Art des Eintrags; Pfade können Leerzeichen enthalten. */
const FIELDS_BEFORE_PATH: Partial<Record<string, number>> = { '1 ': 8, '2 ': 9, 'u ': 10, '? ': 1 }

/** Der Pfad eines Eintrags nach `fields` Angaben, sonst nichts. */
function pathAfter(record: string, fields: number): string | undefined {
  let at = 0
  for (let field = 0; field < fields; field++) {
    at = record.indexOf(' ', at) + 1
    if (at === 0) return undefined
  }
  return record.slice(at) || undefined
}

/** Art und Vormerkung eines geänderten Eintrags (`1`, `2`) aus `XY`: vorne der Index, hinten der Ordner. */
function changedEntry(record: string): Pick<UncommittedFile, 'change' | 'staging'> | undefined {
  const [index, folder] = [record[2] ?? '.', record[3] ?? '.']
  const change = STATUS_CHANGES[index !== '.' ? index : folder]
  if (!change) return undefined
  const staging: Staging = index === '.' ? 'unstaged' : folder === '.' ? 'staged' : 'partly'
  return { change, staging }
}

/** Ein Eintrag aus `--porcelain=v2`; `undefined` bei Kopfzeilen und ignorierten, `invalid`, wenn er nicht passt. */
function uncommittedEntry(record: string, next: string | undefined): UncommittedFile | 'invalid' | undefined {
  const kind = record.slice(0, 2)
  if (record === '' || record.startsWith('# ') || kind === '! ') return undefined
  const fields = FIELDS_BEFORE_PATH[kind]
  const path = fields === undefined ? undefined : pathAfter(record, fields)
  if (path === undefined) return 'invalid'
  if (kind === '? ') return { path, from: null, change: 'untracked', staging: 'unstaged' }
  if (kind === 'u ') return { path, from: null, change: 'conflict', staging: 'unstaged' }
  const entry = changedEntry(record)
  if (!entry || (kind === '2 ' && next === undefined)) return 'invalid'
  return { path, from: kind === '2 ' ? next! : null, ...entry }
}

const OID = '# branch.oid '

/**
 * Liest `git status --porcelain=v2 --branch -z`: der Commit von `HEAD` und die
 * Dateien, die geändert, neu oder im Konflikt sind, relativ zum Ordner mit `/`.
 * Ohne die Kopfzeile `# branch.oid` ist es keine solche Ausgabe.
 */
export function uncommittedOf(output: string): { head: string | null; files: UncommittedFile[] } | undefined {
  const records = output.split('\0')
  const oid = records.find((record) => record.startsWith(OID))?.slice(OID.length)
  if (oid === undefined) return undefined
  const files: UncommittedFile[] = []
  for (let index = 0; index < records.length; index++) {
    const record = records[index]!
    const entry = uncommittedEntry(record, records[index + 1])
    if (entry === 'invalid') return undefined
    if (entry) files.push(entry)
    // Mit `-z` folgt bei Umbenennung und Kopie der alte Pfad als eigener Eintrag.
    if (record.startsWith('2 ')) index++
  }
  return { head: HASH.test(oid) ? oid : null, files }
}
