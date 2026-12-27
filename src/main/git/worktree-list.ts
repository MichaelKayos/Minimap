/**
 * Ein Blick auf die Worktrees eines Repos mit `git worktree list`: für den
 * Beobachter (`worktree-watch.ts`), das Anlegen (`new-worktree.ts`) und das
 * Aufräumen (`worktree-cleanup.ts`); dazu der Zustand eines Worktrees aus
 * `git status` darin und `git rev-list --count`, für beide derselbe.
 */
import { parseCheckoutStatus, statusPaths } from '../../shared/git/checkout-status'
import { gitAvailability } from '../../shared/git/git-availability'
import {
  commitCountOf,
  committedPathsOf,
  parseWorktreeList,
  type WorktreeEntry
} from '../../shared/git/worktree-output'
import { linkedWorktrees, worktreeState, type WorktreeState } from '../../shared/git/worktrees'
import { sameContentOf, squashPathsOf } from '../../shared/git/worktree-squash'
import type { PathPlatform } from '../../shared/path-containment'
import type { GitCli } from '../ports/git-cli'
import type { WorktreeFiles } from '../ports/git-files'
import type { WorktreeMemory } from './worktree-memory'

/** Ein Blick, der nichts zeigt: Der Ordner ist nicht der Hauptordner des Repos. */
export const NOT_MAIN = 'not-main'

/** Taugt `git` für Worktrees in diesem Ordner? Fehlt der Ordner, startet kein `git`. */
export async function worktreesAvailable(
  environmentPath: string,
  { cli, files }: { cli: Pick<GitCli, 'version' | 'head'>; files: Pick<WorktreeFiles, 'kind'> }
) {
  if ((await files.kind(environmentPath)) !== 'directory') return false
  const [version, head] = await Promise.all([cli.version(), cli.head(environmentPath)])
  return gitAvailability(version, head) === 'present'
}

/**
 * Ein Blick: der Hauptordner und seine verknüpften Worktrees. `undefined`: Git
 * sagte gerade nichts Lesbares. Verglichen werden die echten Pfade beider
 * Seiten, so zählt ein Fenster über eine Verknüpfung als derselbe Ordner.
 */
export async function listOf(
  environmentPath: string,
  { cli, files, platform }: { cli: Pick<GitCli, 'listWorktrees'>; files: WorktreeFiles; platform: PathPlatform }
) {
  const run = await cli.listWorktrees(environmentPath)
  if ('reason' in run || run.exitCode !== 0) return undefined
  const entries = parseWorktreeList(run.stdout)
  if (!entries) return undefined
  const [main, ...rest] = entries
  const real = async (path: string) => (await files.realPath(path)) ?? path
  const [mainPath, environment] = await Promise.all([main && real(main.path), real(environmentPath)])
  const resolved = main && mainPath !== undefined ? [{ ...main, path: mainPath }, ...rest] : entries
  const linked = linkedWorktrees(resolved, environment, platform)
  return linked ? { main, linked } : NOT_MAIN
}

/**
 * Was `git status` im Worktree nennt: die Zahl der Einträge (Änderungen und
 * Konflikte, auch neue Dateien) und ihre Pfade relativ zum Worktree.
 * `null` bei einem Fehler, nie „keine“.
 */
async function statusIn(
  folder: string,
  cli: GitCli,
  purpose?: 'removal'
): Promise<{ changes: number; paths: string[] } | null> {
  const run = await cli.status(folder, purpose)
  if ('reason' in run || run.exitCode !== 0) return null
  const counts = parseCheckoutStatus(run.stdout)
  const paths = statusPaths(run.stdout)
  return counts && paths ? { changes: counts.changes + counts.conflicts, paths } : null
}

/**
 * Die Zahl der Commits voraus, gemerkt je Worktree für ein Paar aus seinem und
 * dem Commit der Basis; dazu, ob sein Inhalt in der Basis steckt (`squash`,
 * worktree-management/17), und die Commits der Basis, die ihm fehlen (`behind`,
 * worktree-management/24), je sobald einmal danach gefragt.
 */
export type AheadCache = Map<string, { key: string; ahead: number; squash?: boolean; behind?: number }>

/**
 * Commits des Branches, die der Basis fehlen; `no-base` ohne Branch oder Basis,
 * `null` bei einem Fehler. Hat sich weder sein Commit noch der der Basis bewegt
 * (beide aus der Liste), gilt die letzte Zahl; ein Fehler wird nie gemerkt.
 */
async function aheadOf(
  environmentPath: string,
  entry: WorktreeEntry,
  base: { name: string | null; head: string | null },
  cli: GitCli,
  cache: AheadCache
): Promise<number | 'no-base' | null> {
  if (!entry.branch || !base.name) return 'no-base'
  const key = `${entry.branch}:${entry.head}:${base.name}:${base.head}`
  const known = cache.get(entry.path)
  if (known?.key === key && base.head) return known.ahead
  const ahead = commitCountOf(await cli.countCommits(environmentPath, base.name, entry.branch))
  if (ahead === undefined) {
    cache.delete(entry.path)
    return null
  }
  cache.set(entry.path, { key, ahead })
  return ahead
}

/** Frischer Squash-Vergleich für den Zustand und vor jedem Löschen des Branches (Q37). */
export async function matchesSquash(
  environmentPath: string,
  base: string,
  branch: string,
  cli: Pick<GitCli, 'committedPaths' | 'sameContent'>
): Promise<boolean | undefined> {
  const paths = committedPathsOf(await cli.committedPaths(environmentPath, base, branch, '.'))
  if (paths === undefined) return undefined
  const compared = squashPathsOf(paths)
  return compared === undefined ? false : sameContentOf(await cli.sameContent(environmentPath, base, branch, compared))
}

/**
 * Steckt der Inhalt des Branches in der Basis (Squash-Merge, Q37)? Gefragt nur
 * nach `aheadOf` mit Commits voraus; gemerkt im selben Eintrag wie die Zahl,
 * also nur neu, wenn sich sein Commit oder der der Basis bewegt hat. Erst die
 * Pfade, die der Branch seit der Abzweigung geändert hat (`committedPaths` über
 * alles), dann ob sie in der Basis genauso stehen (`sameContent`). Sagt Git
 * nichts Lesbares, nichts, und nichts wird gemerkt.
 */
async function squashOf(
  environmentPath: string,
  entry: WorktreeEntry,
  base: string,
  cli: GitCli,
  cache: AheadCache
): Promise<boolean | undefined> {
  const known = cache.get(entry.path)
  if (!entry.branch || !known) return undefined
  if (known.squash !== undefined) return known.squash
  const squash = await matchesSquash(environmentPath, base, entry.branch, cli)
  if (squash !== undefined) cache.set(entry.path, { ...known, squash })
  return squash
}

/** Zustände, bei denen „n Commits zurück“ zählt; zusammengeführt ist die Basis immer neuer. */
const BEHIND_COUNTED: readonly WorktreeState['kind'][] = ['clean', 'dirty', 'ahead']

/**
 * Commits der Basis, die dem Branch fehlen (`rev-list --count <branch>..<basis>`,
 * worktree-management/24): Die Basis ist seit der Abzweigung weitergelaufen.
 * Nur für den Beobachter und nur nach `stateOf` bei „sauber“, „offene
 * Änderungen“ und „n Commits voraus“; gemerkt im selben Eintrag wie die Zahl
 * voraus, also nur neu, wenn sich sein Commit oder der der Basis bewegt hat.
 * Ohne Branch, Basis oder gemerkte Zahl voraus und wenn Git nichts Lesbares
 * sagt: nichts, und nichts wird gemerkt.
 */
export async function behindOf(
  entry: WorktreeEntry,
  base: string | null,
  state: WorktreeState | null,
  { environmentPath, cli, cache }: Pick<StateInputs, 'environmentPath' | 'cli' | 'cache'>
): Promise<number | undefined> {
  const known = cache.get(entry.path)
  if (!entry.branch || !base || !known || !state || !BEHIND_COUNTED.includes(state.kind)) return undefined
  if (known.behind !== undefined) return known.behind
  const behind = commitCountOf(await cli.countCommits(environmentPath, entry.branch, base))
  if (behind !== undefined) cache.set(entry.path, { ...known, behind })
  return behind
}

/** Die committeten Pfade, gemerkt je Worktree für seinen Commit, die Basis und den Ordner. */
export type CommittedCache = Map<string, { key: string; paths: string[] }>

/**
 * Die Pfade unter `folder`, die auf dem Branch des Worktrees seit der
 * Abzweigung von `base` committet sind (worktree-management/12). Git läuft nur,
 * wenn sich sein Commit, die Basis oder der Ordner geändert hat; sagt es nichts
 * Lesbares, gilt der letzte Stand (ohne einen: keine), und nichts wird gemerkt.
 */
export async function committedIn(
  environmentPath: string,
  entry: WorktreeEntry,
  { base, folder }: { base: string | null; folder: string },
  cli: Pick<GitCli, 'committedPaths'>,
  cache: CommittedCache
): Promise<string[]> {
  if (!entry.branch || !base) return []
  const key = `${entry.branch}:${entry.head}:${base}:${folder}`
  const known = cache.get(entry.path)
  if (known?.key === key) return known.paths
  const paths = committedPathsOf(await cli.committedPaths(environmentPath, base, entry.branch, folder))
  if (paths === undefined) return known?.paths ?? []
  cache.set(entry.path, { key, paths })
  return paths
}

/**
 * Was der Zustand eines Worktrees braucht: die Umgebung, der Hauptordner und
 * was schon bekannt ist. Das Aufräumen gibt einen leeren `cache`: Es zählt frisch.
 */
export interface StateInputs {
  purpose?: 'removal'
  environmentPath: string
  main: WorktreeEntry | undefined
  cli: GitCli
  memory: Pick<WorktreeMemory, 'recall' | 'rememberCommits'>
  cache: AheadCache
}

/**
 * Der Zustand eines Worktrees und die Pfade, die `git status` darin nennt
 * (`null`: Git sagte nichts Lesbares). „Hatte Commits“ merkt sich das
 * Gedächtnis. Für den Beobachter wie für das Aufräumen derselbe Weg.
 */
export async function stateOf(
  entry: WorktreeEntry,
  folder: boolean,
  base: string | null,
  { environmentPath, main, cli, memory, cache, purpose }: StateInputs
): Promise<{ state: WorktreeState | null; changed: string[] | null }> {
  if (!folder) return { state: { kind: 'missing' }, changed: null }
  const baseHead = base === main?.branch ? (main?.head ?? null) : null
  // Unabhängig voneinander: `status` im Worktree, `rev-list` im Hauptordner.
  const [status, ahead] = await Promise.all([
    statusIn(entry.path, cli, purpose),
    aheadOf(environmentPath, entry, { name: base, head: baseHead }, cli, cache)
  ])
  const gained = typeof ahead === 'number' && ahead > 0
  if (gained && entry.branch) memory.rememberCommits(environmentPath, entry.path, entry.branch)
  const hadCommits = memory.recall(environmentPath, entry.path, entry.branch).hadCommits
  // Nach einem Squash-Merge bleibt der Branch voraus; nur dann, und nur ohne offene Änderungen, fragen.
  const squash =
    gained && base && status?.changes === 0 ? await squashOf(environmentPath, entry, base, cli, cache) : undefined
  return {
    state: worktreeState({ folder, changes: status?.changes ?? null, ahead, hadCommits, squash }),
    changed: status?.paths ?? null
  }
}

export async function linkedFolders(root: string, sources: Parameters<typeof listOf>[1]) {
  const list = await listOf(root, sources)
  return typeof list === 'object' ? list.linked.map((item) => item.path) : []
}
