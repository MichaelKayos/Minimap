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
import type { GitRunReason } from '../../shared/git/git-availability'
import { gitMessageOf } from '../../shared/git/git-message'
import { uncommittedOf } from '../../shared/git/worktree-details'
import { mergedOf, type WorktreeEntry } from '../../shared/git/worktree-output'
import { heldBack } from '../../shared/git/worktree-holds'
import {
  baseCheckedOut,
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
import { sameFolder, type PathPlatform } from '../../shared/path-containment'
import type { GitCli, GitRun } from '../ports/git-cli'
import type { WorktreeFiles } from '../ports/git-files'
import type { Logger } from '../ports/logger'
import { checkUse, endFreeSessions, type WorktreeGuard } from './worktree-holds'
import { listOf, NOT_MAIN, stateOf } from './worktree-list'
import { deletePlanned, type BranchPlan } from './squash-branch'
import type { WorktreeMemory } from './worktree-memory'

export interface CleanUpSources {
  protectRemoval?: ((root: string, branch: string | null, path?: string) => Promise<boolean>) | undefined
  cli: GitCli
  files: WorktreeFiles
  platform: PathPlatform
  log: Pick<Logger, 'error'>
}

/** Was die Rückfrage beim Aufräumen nennt (Q18, Q25); die Sessions kennt die Seite selbst. */
type CleanUpPreview =
  | { ok: true; path: string; branch: string | null; ignored: string[]; untracked: string[] }
  | { ok: false; reason: 'unknown' | 'git' }

/**
 * `gitMessage`: Git's erste Zeile, wenn es `worktree remove` oder `branch -d`
 * verweigerte (worktree-management/17, 18). `keptBranch`: der Branch, der bei
 * `branch-kept` blieb; nur im Hauptprozess, „Branch löschen …“ darf nur ihn löschen.
 * `pending`: nach `timeout` der Plan für den Branch, für „Erneut versuchen“.
 */
type CleanUpResult =
  | { ok: true }
  | {
      ok: false
      reason: CleanUpReason
      gitMessage?: string
      keptBranch?: BranchPlan
      pending?: BranchPlan
      uncertain?: true
    }

/**
 * Wie Entsperren, Entfernen und Wiedersperren ausgingen; geteilt von Aufräumen und „Worktree entfernen …“.
 * `uncertain`: Git endete ohne Ergebnis (Zeitlimit, kein Exit-Code), der Ordner kann halb gelöscht sein;
 * die Reservierung des Ordners bleibt dann (worktree-management/15, `worktree-removal.ts`).
 */
type RemoveFolderResult =
  | { ok: true }
  | { ok: false; reason: 'git' | 'remove-refused' | 'timeout' | 'pr-protected'; gitMessage?: string; uncertain?: true }

/** Was die Rückfrage bei „Eintrag entfernen …“ nennt: die Einträge, die verschwinden, mit ihren Branches. */
type RemoveEntriesPreview =
  | { ok: true; entries: { path: string; branch: string | null }[] }
  | { ok: false; reason: RemoveEntriesReason }

type RemoveEntriesResult = { ok: true } | { ok: false; reason: RemoveEntriesReason }

/** Ist der Lauf gelungen? Nur der Exit-Code zählt, nie der Text einer Meldung (ADR 0016). */
export const succeeded = (run: GitRun): boolean => !('reason' in run) && run.exitCode === 0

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

/** Die Rückfrage beim Aufräumen: Ordner, Branch und die ignorierten und nicht verfolgten Dateien im Worktree. */
export async function cleanUpPreview(
  environmentPath: string,
  path: string,
  sources: CleanUpSources
): Promise<CleanUpPreview> {
  const found = await findWorktree(environmentPath, path, sources)
  if ('reason' in found) return { ok: false, reason: found.reason }
  // Im Ordner des Worktrees, nicht im Hauptordner: Dessen `.env` bleibt.
  const { entry } = found
  const [ignored, status] = await Promise.all([
    sources.cli.listIgnored(entry.path),
    sources.cli.status(entry.path, 'removal')
  ])
  if ('reason' in ignored || ignored.exitCode !== 0 || 'reason' in status || status.exitCode !== 0)
    return { ok: false, reason: 'git' }
  const changes = uncommittedOf(status.stdout)
  if (!changes) return { ok: false, reason: 'git' }
  const untracked = changes.files.filter((file) => file.change === 'untracked').map((file) => file.path)
  return { ok: true, path: entry.path, branch: entry.branch, ignored: ignoredFilesOf(ignored.stdout), untracked }
}

/** Die Basis wie im Beobachter: gemerkt, sonst der Branch des Hauptordners. */
function baseOf(
  environmentPath: string,
  { main, entry }: { main: WorktreeEntry | undefined; entry: WorktreeEntry },
  memory: WorktreeMemory
): string | null {
  return memory.recall(environmentPath, entry.path, entry.branch).base ?? main?.branch ?? null
}

/**
 * Ist die Basis im Hauptordner ausgecheckt (Q39)? Derselbe Maßstab wie das
 * Angebot in der Oberfläche, frisch aus der Liste von Git.
 */
export function onBase(
  environmentPath: string,
  found: { main: WorktreeEntry | undefined; entry: WorktreeEntry },
  memory: WorktreeMemory
): boolean {
  return baseCheckedOut(baseOf(environmentPath, found, memory), found.main?.branch ?? null)
}

/** Der Zustand des Worktrees wie im Beobachter (`stateOf`), aber frisch gezählt: ohne gemerkte Zahlen. */
export async function freshState(
  environmentPath: string,
  { main, entry }: { main: WorktreeEntry | undefined; entry: WorktreeEntry },
  sources: CleanUpSources,
  memory: WorktreeMemory
): Promise<WorktreeState | null> {
  const folder = (await sources.files.kind(entry.path)) === 'directory'
  const base = baseOf(environmentPath, { main, entry }, memory)
  const inputs = { environmentPath, main, cli: sources.cli, memory, cache: new Map(), purpose: 'removal' as const }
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

/** Ein Squash bindet die Löschung an die gerade verglichenen Spitzen beider Branches. */
function branchPlan(
  state: WorktreeState | null,
  entry: WorktreeEntry,
  main: WorktreeEntry | undefined
): BranchPlan | undefined {
  if (!state || !main || !entry.branch) return undefined
  return {
    branch: entry.branch,
    squash: branchDeletion(state) === 'force' ? { branch: main.branch, head: main.head } : false,
    tip: entry.head
  }
}

function matchesAutomatic(
  environmentPath: string,
  entry: WorktreeEntry,
  memory: WorktreeMemory,
  own: boolean,
  expected: { branch: string; head: string }
) {
  return (
    own &&
    expected.branch === entry.branch &&
    expected.head === entry.head &&
    memory.recall(environmentPath, entry.path, entry.branch).automaticBranch === entry.branch
  )
}

/** Vor jeder Wirkung den PR-Schutz prüfen, erst danach die bestätigten freien Sessions beenden. */
export async function removeChecked(
  environmentPath: string,
  entry: WorktreeEntry,
  sources: CleanUpSources,
  memory: WorktreeMemory,
  guard: WorktreeGuard,
  holds: { own: boolean; ending: Parameters<typeof endFreeSessions>[2]; automatic: boolean }
): Promise<RemoveFolderResult | { ok: false; reason: 'running' | 'stop-failed' | 'changed' }> {
  if (await sources.protectRemoval?.(environmentPath, entry.branch, entry.path))
    return { ok: false, reason: 'pr-protected' }
  const ended = await endFreeSessions(entry.path, guard, holds.ending)
  if (ended !== 'ended') return { ok: false, reason: ended }
  if (holds.automatic && (await sources.files.detachModules?.(entry.path)) === false)
    return { ok: false, reason: 'changed' }
  const removed = await removeFolder(environmentPath, entry, holds.own, sources, checkUse(guard))
  if (removed.ok) memory.markRemoved(environmentPath, [entry.path])
  return removed
}

/**
 * Räumt den Worktree `path` auf (Q17, Q25, Q38, Q39): prüfen, die freien
 * Sessions der Rückfrage beenden, Sperre lösen, `worktree remove` ohne
 * `--force`, dann `branch -d`. Verweigert Git das Entfernen, sperrt Minimap
 * wieder, was sie entsperrt hat. Nach einem Zeitlimit kann der Ordner halb
 * gelöscht sein; dann folgt kein `branch -d`. `guard` liest erst nach allen
 * Blicken in Git, so nah wie möglich am ersten Schritt.
 */
export async function cleanUpWorktree(
  environmentPath: string,
  path: string,
  sources: CleanUpSources,
  memory: WorktreeMemory,
  guard: WorktreeGuard,
  automatic?: { branch: string; head: string }
): Promise<CleanUpResult> {
  const found = await findWorktree(environmentPath, path, sources)
  if ('reason' in found) return { ok: false, reason: found.reason }
  const { main, entry } = found
  const { cli } = sources
  const own = memory.isOwn(environmentPath, entry.path)
  if (automatic && !matchesAutomatic(environmentPath, entry, memory, own, automatic))
    return { ok: false, reason: 'changed' }
  const state = await freshState(environmentPath, found, sources, memory)
  const merged = await mergedIntoMain(environmentPath, entry.branch, main, cli)
  const holds = await guard.holds(entry.path)
  const refusal = cleanUpRefusal({
    state,
    mergedIntoMain: merged,
    baseCheckedOut: onBase(environmentPath, found, memory),
    locked: entry.locked,
    own,
    running: heldBack(holds, guard.confirmed)
  })
  if (refusal) return { ok: false, reason: refusal }
  const plan = branchPlan(state, entry, main)
  if (!plan) return { ok: false, reason: 'changed' }
  const removed = await removeChecked(environmentPath, entry, sources, memory, guard, {
    own,
    ending: holds.ending,
    automatic: !!automatic
  })
  if (!removed.ok) return removed.reason === 'timeout' ? { ...removed, pending: plan } : removed
  return deleteBranchOf(environmentPath, plan, sources)
}

/** Der letzte Schritt des Aufräumens: den Branch nach Plan löschen; bleibt er, `branch-kept` mit dem Plan. */
export async function deleteBranchOf(
  environmentPath: string,
  plan: BranchPlan,
  sources: CleanUpSources
): Promise<CleanUpResult> {
  const deleted = await deletePlanned(environmentPath, plan, sources)
  if (deleted && succeeded(deleted)) return { ok: true }
  const gitMessage = deleted && gitMessageOf(deleted)
  const kept = { ok: false as const, reason: 'branch-kept' as const, keptBranch: plan }
  return gitMessage === undefined ? kept : { ...kept, gitMessage }
}

/**
 * Entfernt den Ordner eines geprüften Worktrees: die eigene Sperre lösen,
 * `worktree remove` ohne `--force`. Verweigert Git, sperrt Minimap wieder, was
 * sie entsperrt hat, und nennt Git's erste Zeile. Nach einem Zeitlimit kann der
 * Ordner halb gelöscht sein. Das Gedächtnis ändert, wer ihn ruft. `force`
 * nur für den halb angelegten Worktree (`discardIncomplete`, Q42) und nach einem
 * Zeitlimit (`retryRemoval`).
 */
export async function removeFolder<B extends 'running' | 'used' | 'changed'>(
  environmentPath: string,
  entry: WorktreeEntry,
  own: boolean,
  sources: CleanUpSources,
  check: (path: string) => Promise<B | undefined>,
  force = false
): Promise<RemoveFolderResult | { ok: false; reason: B }> {
  if (await sources.protectRemoval?.(environmentPath, entry.branch, entry.path))
    return { ok: false, reason: 'pr-protected' }
  const unlocked = own ? await unlockOwn(environmentPath, entry, sources.cli) : false
  if (unlocked === 'failed') return { ok: false, reason: 'git' }
  return removeUnlocked(environmentPath, entry, sources, check, { own, force, unlocked })
}

async function removeUnlocked<B extends 'running' | 'used' | 'changed'>(
  environmentPath: string,
  entry: WorktreeEntry,
  sources: CleanUpSources,
  check: (path: string) => Promise<B | undefined>,
  { own, force, unlocked }: { own: boolean; force: boolean; unlocked: boolean }
): Promise<RemoveFolderResult | { ok: false; reason: B }> {
  // Während Git entsperrt, kann eine Session starten oder fortgesetzt werden.
  // Vor --force gilt die letzte Prüfung auch für einen Worktree ohne eigene Sperre.
  let removed: GitRun | undefined
  try {
    const busy = (own || force) && (await check(entry.path))
    if (busy) return { ok: false, reason: busy }
    removed = await (force ? sources.cli.forceRemoveWorktree : sources.cli.removeWorktree)(environmentPath, entry.path)
  } finally {
    if (unlocked && (!removed || !succeeded(removed))) await lockAgain(environmentPath, entry.path, sources)
  }
  return removalResult(removed)
}

function removalResult(removed: GitRun): RemoveFolderResult {
  if (succeeded(removed)) return { ok: true }
  if ('reason' in removed) return withoutResult(removed.reason)
  const gitMessage = gitMessageOf(removed)
  return gitMessage === undefined
    ? { ok: false, reason: 'remove-refused' }
    : { ok: false, reason: 'remove-refused', gitMessage }
}

/** Git lief ohne Ergebnis: Bei Zeitlimit oder fehlendem Ergebnis belegt der Port kein Ende des Löschvorgangs. */
function withoutResult(reason: GitRunReason): RemoveFolderResult {
  const uncertain = reason === 'timeout' || reason === 'failed'
  const refused = {
    ok: false as const,
    reason: reason === 'timeout' ? ('timeout' as const) : ('remove-refused' as const)
  }
  return uncertain ? { ...refused, uncertain: true } : refused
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
