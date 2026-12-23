/**
 * Was Minimap aus den Worktrees eines Repos ableitet (worktree-management/08,
 * Spec „Besitzer“ und „Anzeige und Verwaltung“): ob die Umgebung der
 * Hauptordner ist, zu welchem Worktree eine Session gehört, wem ein Worktree
 * gehört und sein Zustand als Wort. Reine Funktionen; Fälle in
 * `fixtures/git/worktrees.json`.
 */
import * as v from 'valibot'
import type { AbsolutePath } from '../brands'
import { cwdMatches, sameFolder, type PathPlatform } from '../path-containment'
import type { WorktreeEntry } from './worktree-output'

/** Ein Ordner, wie `git worktree list` ihn nennt: ein voller Pfad des Systems, markiert über ein Schema (architecture/103). */
const gitFolderSchema = v.pipe(v.string(), v.brand('AbsolutePath'))

/** Der Ordner eines Worktrees (oder der Umgebung, aus der er stammt) als `AbsolutePath`, für die Ports der Dateien. */
export const gitFolder = (path: string): AbsolutePath => v.parse(gitFolderSchema, path)

/** Wem ein Worktree gehört (Q2, Q8): einem Ticket, einem Feature oder keinem (freie Session). */
export type WorktreeOwner =
  | { kind: 'ticket'; feature: string; number: string }
  | { kind: 'feature'; feature: string }
  | { kind: 'none' }

/**
 * Der Zustand als Wort (Q11). `missing`: Der Ordner fehlt, auch wenn Git den
 * Eintrag noch führt (ein gesperrter Worktree ohne Ordner ist nicht `prunable`).
 * `merged` mit `squash`: Der Branch hat noch Commits voraus, sein Inhalt steckt
 * aber in der Basis (Squash-Merge, Q37); Aufräumen löscht ihn dann auch
 * ohne `branch -d`, nur auf dem geprüften Commit. `dirty` mit `commits`: so
 * viele Commits ist er außerdem voraus (worktree-management/28).
 */
export type WorktreeState =
  | { kind: 'clean' }
  | { kind: 'dirty'; commits?: number }
  | { kind: 'ahead'; commits: number }
  | { kind: 'merged'; squash?: true }
  | { kind: 'missing' }

/** Was über einen Worktree feststeht, aus Ordner, `git status` und `git rev-list --count`. */
export interface WorktreeFacts {
  /** Gibt es den Ordner? */
  folder: boolean
  /** Einträge aus `git status` (Änderungen und Konflikte); `null`: Git sagte nichts Lesbares. */
  changes: number | null
  /**
   * Commits des Branches, die der Basis fehlen; `no-base` ohne Branch oder ohne
   * Basis (etwa ein Hauptordner ohne Branch), `null`: `rev-list` sagte nichts Lesbares.
   */
  ahead: number | 'no-base' | null
  /** War der Branch schon einmal voraus? Gemerkt im Benutzerdatenordner, Git weiß es nicht. */
  hadCommits: boolean
  /**
   * Steht jede Datei, die der Branch geändert hat, in der Basis genauso (Q37)?
   * Gefragt nur bei Commits voraus; ohne Antwort nicht.
   */
  squash?: boolean | undefined
}

const PREFIX = 'minimap/'
const FREE_SESSION = /^(?:session|package)-[^/]+$/
/** Das Blatt eines Feature-Branches (Q33), auch mit Zusatz: `feature`, `feature-2`. */
const FEATURE_LEAF = /^feature(?:-\d+)?$/
const TICKET = /^(\d+)(?:-[^/]+)?$/

/**
 * Die verknüpften Worktrees, wenn die Umgebung der Hauptordner des Repos ist,
 * also der erste Eintrag von `git worktree list`. Sonst `undefined`: In einem
 * Unterordner des Repos oder in einem Worktree selbst gibt `rev-parse` auch
 * „present“, die Sessions der anderen Ordner gehören dort aber nicht hin.
 * Nackte Einträge zählen nicht.
 */
export function linkedWorktrees(
  entries: readonly WorktreeEntry[],
  environmentPath: string,
  platform: PathPlatform
): WorktreeEntry[] | undefined {
  const [main, ...linked] = entries
  if (!main || main.bare || !sameFolder(main.path, environmentPath, platform)) return undefined
  return linked.filter((entry) => !entry.bare)
}

/**
 * Der Worktree, in dem `cwd` liegt; bei verschachtelten der innerste, so
 * gehört eine Session in `<Ordner>/.claude/worktrees/x` zu `x`, nicht zum
 * Hauptordner. `undefined`: in keinem.
 */
export function worktreeRootOf(cwd: string, roots: readonly string[], platform: PathPlatform): string | undefined {
  let found: string | undefined
  for (const root of roots) {
    if (!cwdMatches(root, cwd, platform)) continue
    if (found === undefined || cwdMatches(found, root, platform)) found = root
  }
  return found
}

/**
 * Der Besitzer aus dem Branch-Namen (Q8, Q33): `minimap/<feature>/<nn-slug>`
 * ein Ticket, `minimap/<feature>/feature` (auch mit Zusatz `feature-2`) ein
 * Feature, `minimap/session-<kurz>` keiner. `undefined`: nicht abzuleiten
 * (fremder Branch, ohne Branch, `minimap/<x>` aus der Zeit vor Q33). Was
 * Minimap beim Anlegen im Benutzerdatenordner gemerkt hat, gilt vorher
 * (worktree-management/04).
 */
export function ownerOfBranch(branch: string | null): WorktreeOwner | undefined {
  if (!branch?.startsWith(PREFIX)) return undefined
  const rest = branch.slice(PREFIX.length)
  if (FREE_SESSION.test(rest)) return { kind: 'none' }
  const [feature, leaf, ...deeper] = rest.split('/')
  if (!feature || leaf === undefined || deeper.length > 0) return undefined
  if (FEATURE_LEAF.test(leaf)) return { kind: 'feature', feature }
  const number = TICKET.exec(leaf)?.[1]
  return number === undefined ? undefined : { kind: 'ticket', feature, number }
}

/**
 * Der Zustand, in dieser Reihenfolge: fehlt (Ordner), offene
 * Änderungen, n Commits voraus, zusammengeführt, sauber. `null`, wenn Git
 * nichts Lesbares sagte: Ein Fehler ist nie „sauber“.
 *
 * Zusammengeführt heißt: keine Commits mehr voraus, aber früher welche. Ein
 * frischer Branch hat auch keine voraus, und `merge-base --is-ancestor` ist
 * für ihn wahr; Git allein unterscheidet ihn nicht von einem zusammengeführten.
 * Darum zählt, ob Minimap ihn schon einmal voraus sah (`hadCommits`). Im
 * Zweifel „sauber“: „zusammengeführt“ gibt später das Aufräumen frei. Ein
 * Branch mit Commits voraus, dessen Inhalt in der Basis steckt (`squash`), heißt
 * „zusammengeführt (Squash)“ (Q37).
 */
export function worktreeState({ folder, changes, ahead, hadCommits, squash }: WorktreeFacts): WorktreeState | null {
  if (!folder) return { kind: 'missing' }
  if (changes === null) return null
  if (changes > 0) return typeof ahead === 'number' && ahead > 0 ? { kind: 'dirty', commits: ahead } : { kind: 'dirty' }
  if (ahead === null) return null
  if (ahead === 'no-base') return { kind: 'clean' }
  if (ahead > 0) return squash ? { kind: 'merged', squash: true } : { kind: 'ahead', commits: ahead }
  return hadCommits ? { kind: 'merged' } : { kind: 'clean' }
}

/** Der Name eines Worktrees: der letzte Teil seines Pfads. */
export function worktreeName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).at(-1) ?? path
}

/**
 * Gehört eine Session mit diesem Arbeitsordner zur Umgebung? Im Ordner der
 * Umgebung wie bisher (`cwdMatches`), dazu in jedem ihrer Worktrees, wo er
 * auch liegt (Q20).
 */
export function inEnvironment(
  environmentPath: string,
  cwd: string,
  roots: readonly string[],
  platform: PathPlatform
): boolean {
  return cwdMatches(environmentPath, cwd, platform) || worktreeRootOf(cwd, roots, platform) !== undefined
}

/**
 * Wie Worktrees in der Umgebung gehen (worktree-management/09): `git` mit Git;
 * `none` ohne nutzbares Git, ohne Repo oder wenn die Umgebung nicht der
 * Hauptordner ihres Repos ist. Später kommt die Kopie ohne Git dazu.
 */
export const WORKTREE_SUPPORT = ['git', 'none'] as const
export type WorktreeSupport = (typeof WORKTREE_SUPPORT)[number]

/** Was ein Fenster über einen Worktree seiner Umgebung erfährt (Ereignis `git.worktrees`). */
export interface WorktreeView {
  /** Nur beim Anlegen durch den Autopiloten gemerkt. Ein Branchwechsel ändert diese Herkunft nicht. */
  automaticBranch?: string
  /** Der Ordner, wie Git ihn nennt; derselbe Wert wie `Session.worktree`. */
  path: string
  /** Ohne Branch (detached) `null`. */
  branch: string | null
  /** Wovon der Branch abzweigte: gemerkt, sonst der Branch des Hauptordners; `null`, wenn keiner bekannt ist. */
  base: string | null
  owner: WorktreeOwner
  /** `null`: nicht festgestellt, etwa weil Git nichts Lesbares sagte. */
  state: WorktreeState | null
  /** Wann Minimap den Worktree zuerst sah (ms seit 1970); ordnet den Reiter „Worktrees“, neueste zuerst. */
  since: number
  /**
   * Git führt den Eintrag mit einer Sperre, die nicht von Minimap ist: „Aufräumen“
   * und „Worktree entfernen …“ sind gesperrt, und fehlt der Ordner, entfernt ihn
   * auch „Eintrag entfernen …“ nicht (`isPruneCandidate`). Vor Git 2.31 unbekannt.
   */
  lockedByOther?: true
  /**
   * Commits der Basis, die dem Branch fehlen, nur wenn es welche gibt: Die Basis
   * ist seit der Abzweigung weitergelaufen (worktree-management/24, Notiz G08).
   * Nur bei „sauber“, „offene Änderungen“ und „n Commits voraus“ gezählt.
   */
  behind?: number
  /** Der Commit von `HEAD`, wenn Git ihn nennt: So bringt jeder neue Commit eine neue Meldung (worktree-management/16). */
  head?: string
  /**
   * Der Hauptordner steht nicht auf der Basis (`baseCheckedOut`, Q39), mit seinem
   * Branch (`null` ohne Branch): Dann gibt es statt „Aufräumen“ „Worktree
   * entfernen …“ (worktree-management/18). Fehlt es, steht er auf der Basis.
   */
  offBase?: { mainBranch: string | null }
  /**
   * Nicht vorbereitet (worktree-management/20): Die Vorbereitung des letzten
   * Starts lief nicht bis zum Ende (abgebrochen, gescheitert, übergangen; Ticket
   * 19 merkt es). Nur mit Ordner; „Vorbereiten“ holt sie nach. Fehlt es, lief sie.
   */
  unprepared?: true
}
