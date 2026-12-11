/**
 * Aufräumen und Eintrag entfernen (worktree-management/11, Spec Q17, Q18, Q25,
 * Q30, ADR 0016). Alles beginnt mit einem frischen `git worktree list`: Was
 * die Seite nennt, gilt nur, wenn Git es gerade auch nennt. Vor dem ersten
 * Schritt, der etwas ändert, prüft Minimap alles, was später scheitern könnte;
 * scheitert danach doch ein Schritt, bleibt der Rest stehen und der Grund
 * kommt zurück, nie eine Ausnahme. Was entfernt ist, merkt das Gedächtnis,
 * bevor sich die Ordner der Umgebung ändern: Seine Sessions bleiben so in der
 * Umgebung, als „Worktree entfernt“.
 */
import { gitMessageOf } from '../../shared/git/git-message'
import { mergedOf, type WorktreeEntry } from '../../shared/git/worktree-output'
import {
  branchDeletion,
  cleanUpRefusal,
  ignoredFilesOf,
  pruneCandidates,
  sameEntries,
  type CleanUpReason,
  type PruneCandidate,
  type RemoveEntriesReason
} from '../../shared/git/worktree-cleanup'
import type { WorktreeState } from '../../shared/git/worktrees'
import { cwdMatches, sameFolder, type PathPlatform } from '../../shared/path-containment'
import type { Session } from '../../shared/session'
import type { GitCli, GitRun } from '../ports/git-cli'
import type { WorktreeFiles } from '../ports/git-files'
import type { Logger } from '../ports/logger'
import { listOf, NOT_MAIN, stateOf } from './worktree-list'
import type { WorktreeMemory } from './worktree-memory'

export interface CleanUpSources {
  cli: GitCli
  files: WorktreeFiles
  platform: PathPlatform
  log: Pick<Logger, 'error'>
}

/** Was die Rückfrage beim Aufräumen nennt (Q18, Q25); die Sessions kennt die Seite selbst. */
type CleanUpPreview =
  | { ok: true; path: string; branch: string | null; ignored: string[] }
  | { ok: false; reason: 'unknown' | 'git' }

/** `gitMessage`: Git's erste Zeile, wenn es `worktree remove` verweigerte (worktree-management/17). */
type CleanUpResult = { ok: true } | { ok: false; reason: CleanUpReason; gitMessage?: string }

/** Wie Entsperren, Entfernen und Wiedersperren ausgingen; geteilt von Aufräumen und „Worktree entfernen …“. */
type RemoveFolderResult =
  | { ok: true }
  | { ok: false; reason: 'git' | 'remove-refused' | 'timeout'; gitMessage?: string }

/** Was die Rückfrage bei „Eintrag entfernen …“ nennt: die Einträge, die verschwinden, mit ihren Branches. */
type RemoveEntriesPreview =
  | { ok: true; entries: { path: string; branch: string | null }[] }
  | { ok: false; reason: RemoveEntriesReason }

type RemoveEntriesResult = { ok: true } | { ok: false; reason: RemoveEntriesReason }

/** Ist der Lauf gelungen? Nur der Exit-Code zählt, nie der Text einer Meldung (ADR 0016). */
const succeeded = (run: GitRun): boolean => !('reason' in run) && run.exitCode === 0

/** Der Hauptordner und der verknüpfte Worktree `path`, frisch von Git; sonst der Grund. */
export async function findWorktree(
  environmentPath: string,
  path: string,
  sources: CleanUpSources
): Promise<{ main: WorktreeEntry | undefined; entry: WorktreeEntry } | { reason: 'unknown' | 'git' }> {
  const list = await listOf(environmentPath, sources)
  if (list === undefined) return { reason: 'git' }
  if (list === NOT_MAIN) return { reason: 'unknown' }
  const entry = list.linked.find((linked) => sameFolder(linked.path, path, sources.platform))
  return entry ? { main: list.main, entry } : { reason: 'unknown' }
}

/** Was „läuft eine Session darin?“ braucht: die Sessions der Umgebung und was die Terminals gerade starten oder fortsetzen. */
export interface SessionActivity {
  sessions: {
    environmentSessions(
      environmentPath: string,
      options: { fresh: boolean }
    ): Promise<readonly Pick<Session, 'id' | 'worktree' | 'location'>[]>
  }
  terminals: { isStartingIn(folder: string): boolean; isResuming(sessionId: string): boolean }
}

/**
 * Läuft gerade eine Session im Worktree `path`? Frisch gelesen, kurz vor dem
 * Aufräumen (Q17); auch eine, die dort gerade startet oder fortgesetzt wird.
 * Derselbe Ordner zählt, wie Git und die Session ihn auch schreiben (`sameFolder`).
 */
export function sessionRunningIn(
  environmentPath: string,
  { sessions, terminals }: SessionActivity,
  platform: PathPlatform
): (path: string) => Promise<boolean> {
  return async (path) =>
    terminals.isStartingIn(path) ||
    (await sessions.environmentSessions(environmentPath, { fresh: true })).some(
      (session) =>
        session.worktree !== undefined &&
        sameFolder(session.worktree, path, platform) &&
        (session.location !== 'nowhere' || terminals.isResuming(session.id))
    )
}

/** Was „ist eine Shell im Worktree offen?“ braucht: die Startordner der Shells, die noch nicht beendet sind. */
export interface ShellActivity {
  terminals: { shellFolders(): readonly string[] }
}

/**
 * Ist eine Shell im Worktree `path` offen, in seinem Ordner oder darunter
 * (worktree-management/22)? Dann läuft er wie mit einer Session: Aufräumen und
 * Entfernen warten. Derselbe Ordner zählt in jeder Schreibweise (`cwdMatches`).
 * Ein Start, der gerade erst geprüft wird, fehlt hier noch (Ticket 15).
 */
export function shellOpenIn({ terminals }: ShellActivity, platform: PathPlatform): (path: string) => boolean {
  return (path) => terminals.shellFolders().some((folder) => cwdMatches(path, folder, platform))
}

/** Die Rückfrage beim Aufräumen: Ordner, Branch und die ignorierten Dateien im Worktree, die verloren gehen. */
export async function cleanUpPreview(
  environmentPath: string,
  path: string,
  sources: CleanUpSources
): Promise<CleanUpPreview> {
  const found = await findWorktree(environmentPath, path, sources)
  if ('reason' in found) return { ok: false, reason: found.reason }
  // Im Ordner des Worktrees, nicht im Hauptordner: Dessen `.env` bleibt.
  const run = await sources.cli.listIgnored(found.entry.path)
  if ('reason' in run || run.exitCode !== 0) return { ok: false, reason: 'git' }
  return { ok: true, path: found.entry.path, branch: found.entry.branch, ignored: ignoredFilesOf(run.stdout) }
}

/** Der Zustand des Worktrees wie im Beobachter (`stateOf`), aber frisch gezählt: ohne gemerkte Zahlen. */
export async function freshState(
  environmentPath: string,
  { main, entry }: { main: WorktreeEntry | undefined; entry: WorktreeEntry },
  sources: CleanUpSources,
  memory: WorktreeMemory
): Promise<WorktreeState | null> {
  const folder = (await sources.files.kind(entry.path)) === 'directory'
  const base = memory.recall(environmentPath, entry.path, entry.branch).base ?? main?.branch ?? null
  const inputs = { environmentPath, main, cli: sources.cli, memory, cache: new Map() }
  return (await stateOf(entry, folder, base, inputs)).state
}

/** Enthält der HEAD des Hauptordners den Branch? Daran misst `branch -d` (die Branches haben keinen Upstream). */
async function mergedIntoMain(
  environmentPath: string,
  branch: string | null,
  main: WorktreeEntry | undefined,
  cli: GitCli
): Promise<boolean | undefined> {
  if (!branch || !main?.head) return undefined
  return mergedOf(await cli.isMerged(environmentPath, branch, main.head))
}

/**
 * Räumt den Worktree `path` auf (Q17, Q25): prüfen, Sperre lösen,
 * `worktree remove` ohne `--force`, dann `branch -d`. Verweigert Git das
 * Entfernen, sperrt Minimap wieder, was sie entsperrt hat. Nach einem
 * Zeitlimit kann der Ordner halb gelöscht sein; dann folgt kein `branch -d`.
 * `running` fragt erst nach allen Blicken in Git, so nah wie möglich am ersten Schritt.
 */
export async function cleanUpWorktree(
  environmentPath: string,
  path: string,
  sources: CleanUpSources,
  memory: WorktreeMemory,
  running: (path: string) => Promise<boolean>
): Promise<CleanUpResult> {
  const found = await findWorktree(environmentPath, path, sources)
  if ('reason' in found) return { ok: false, reason: found.reason }
  const { main, entry } = found
  const { cli } = sources
  const own = memory.isOwn(environmentPath, entry.path)
  const state = await freshState(environmentPath, found, sources, memory)
  const refusal = cleanUpRefusal({
    state,
    mergedIntoMain: await mergedIntoMain(environmentPath, entry.branch, main, cli),
    locked: entry.locked,
    own,
    running: await running(entry.path)
  })
  if (refusal || !state) return { ok: false, reason: refusal ?? 'changed' }
  const removed = await removeFolder(environmentPath, entry, own, sources)
  if (!removed.ok) return removed
  memory.markRemoved(environmentPath, [entry.path])
  // `entry.branch` gibt es: Ohne Branch wäre der Worktree nie „zusammengeführt“. `-D` nur
  // nach dem frischen Squash-Vergleich eben (Q37), nie nach dem, was die Seite meinte.
  const remove = branchDeletion(state) === 'force' ? cli.forceDeleteBranch : cli.deleteBranch
  const deleted = await remove(environmentPath, entry.branch!)
  return succeeded(deleted) ? { ok: true } : { ok: false, reason: 'branch-kept' }
}

/**
 * Entfernt den Ordner eines geprüften Worktrees: die eigene Sperre lösen,
 * `worktree remove` ohne `--force`. Verweigert Git, sperrt Minimap wieder, was
 * sie entsperrt hat, und nennt Git's erste Zeile. Nach einem Zeitlimit kann der
 * Ordner halb gelöscht sein. Das Gedächtnis ändert, wer ihn ruft. `force`
 * nur für den halb angelegten Worktree (`discardIncomplete`, Q42).
 */
export async function removeFolder(
  environmentPath: string,
  entry: WorktreeEntry,
  own: boolean,
  sources: CleanUpSources,
  force = false
): Promise<RemoveFolderResult> {
  const unlocked = own ? await unlockOwn(environmentPath, entry, sources.cli) : false
  if (unlocked === 'failed') return { ok: false, reason: 'git' }
  const removed = await (force ? sources.cli.forceRemoveWorktree : sources.cli.removeWorktree)(
    environmentPath,
    entry.path
  )
  if (succeeded(removed)) return { ok: true }
  if (unlocked) await lockAgain(environmentPath, entry.path, sources)
  if ('reason' in removed) return { ok: false, reason: removed.reason === 'timeout' ? 'timeout' : 'remove-refused' }
  const gitMessage = gitMessageOf(removed)
  return gitMessage === undefined
    ? { ok: false, reason: 'remove-refused' }
    : { ok: false, reason: 'remove-refused', gitMessage }
}

/**
 * Löst die eigene Sperre vor `worktree remove`: `true` entsperrt, `false` war
 * nicht gesperrt, `failed` Git verweigerte. Eine fremde Sperre erreicht diesen
 * Schritt nie (`cleanUpRefusal`). Vor Git 2.31 meldet die Liste keine Sperre;
 * Minimap versucht es dann trotzdem und nimmt ein Nein als „war nicht gesperrt“.
 */
async function unlockOwn(environmentPath: string, entry: WorktreeEntry, cli: GitCli): Promise<boolean | 'failed'> {
  if (succeeded(await cli.unlockWorktree(environmentPath, entry.path))) return true
  return entry.locked ? 'failed' : false
}

async function lockAgain(environmentPath: string, path: string, { cli, log }: CleanUpSources): Promise<void> {
  const locked = await cli.lockWorktree(environmentPath, path)
  if (!succeeded(locked)) log.error('worktrees.lock-again', locked)
}

/** Die Einträge, die „Eintrag entfernen …“ entfernt, frisch von Git (Q30). */
async function candidatesOf(
  environmentPath: string,
  sources: CleanUpSources,
  memory: WorktreeMemory
): Promise<PruneCandidate[] | { reason: RemoveEntriesReason }> {
  const list = await listOf(environmentPath, sources)
  if (list === undefined) return { reason: 'git' }
  if (list === NOT_MAIN) return { reason: 'unknown' }
  const entries = await Promise.all(
    list.linked.map(async (entry) => ({
      ...entry,
      folder: (await sources.files.kind(entry.path)) === 'directory',
      own: memory.isOwn(environmentPath, entry.path)
    }))
  )
  return pruneCandidates(entries)
}

/** Die Rückfrage bei „Eintrag entfernen …“: alle Einträge, die verschwinden, und ihre Branches, die bleiben. */
export async function removeEntriesPreview(
  environmentPath: string,
  sources: CleanUpSources,
  memory: WorktreeMemory
): Promise<RemoveEntriesPreview> {
  const candidates = await candidatesOf(environmentPath, sources, memory)
  if ('reason' in candidates) return { ok: false, reason: candidates.reason }
  return { ok: true, entries: candidates.map(({ path, branch }) => ({ path, branch })) }
}

/**
 * Entfernt die verwaisten Einträge (Q30): die eigenen Sperren lösen, dann
 * `worktree prune`. Nur, wenn es genau die bestätigten sind: `prune` lässt
 * sich nicht auf einzelne beschränken. Branches löscht Minimap hier nie.
 * Als entfernt gilt, was Git danach nicht mehr nennt.
 */
export async function removeEntries(
  environmentPath: string,
  confirmed: readonly string[],
  sources: CleanUpSources,
  memory: WorktreeMemory
): Promise<RemoveEntriesResult> {
  const candidates = await candidatesOf(environmentPath, sources, memory)
  if ('reason' in candidates) return { ok: false, reason: candidates.reason }
  if (!sameEntries(confirmed, candidates)) return { ok: false, reason: 'changed' }
  const unlocked = await unlockCandidates(environmentPath, candidates, sources)
  if (unlocked === undefined) return { ok: false, reason: 'git' }
  if (!succeeded(await sources.cli.pruneWorktrees(environmentPath))) {
    await lockAll(environmentPath, unlocked, sources)
    return { ok: false, reason: 'git' }
  }
  const after = await listOf(environmentPath, sources)
  // Was Git danach nennt, weiß Minimap nicht: Nichts gilt als entfernt.
  if (typeof after !== 'object') return { ok: false, reason: 'unconfirmed' }
  const still = (path: string) => after.linked.some((entry) => sameFolder(entry.path, path, sources.platform))
  const gone = candidates.filter(({ path }) => !still(path))
  memory.markRemoved(
    environmentPath,
    gone.map(({ path }) => path)
  )
  if (gone.length === candidates.length) return { ok: true }
  // Was blieb, sperrt Minimap wieder, wenn sie es entsperrt hatte.
  await lockAll(environmentPath, unlocked.filter(still), sources)
  return { ok: false, reason: 'kept' }
}

/**
 * Löst die Sperren der Kandidaten, die es versuchen sollen; die Ordner, die
 * entsperrt sind. Verweigert Git bei einem gemeldet gesperrten, sperrt Minimap
 * die schon entsperrten wieder: `undefined`. Ein Nein bei einem eigenen, den
 * Git nicht gesperrt nennt (vor 2.31), hält nicht auf.
 */
async function unlockCandidates(
  environmentPath: string,
  candidates: readonly PruneCandidate[],
  sources: CleanUpSources
): Promise<string[] | undefined> {
  const unlocked: string[] = []
  for (const { path, unlock, locked } of candidates) {
    if (!unlock) continue
    if (succeeded(await sources.cli.unlockWorktree(environmentPath, path))) unlocked.push(path)
    else if (locked) {
      await lockAll(environmentPath, unlocked, sources)
      return undefined
    }
  }
  return unlocked
}

async function lockAll(environmentPath: string, paths: readonly string[], sources: CleanUpSources): Promise<void> {
  for (const path of paths) await lockAgain(environmentPath, path, sources)
}
