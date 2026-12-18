/**
 * Was in einem Worktree passiert ist (worktree-management/16): für die Ansicht
 * eines Worktrees die Commits seines Branches seit der Abzweigung, die dort
 * committeten Dateien, was noch offen ist, und wie weit er der Basis voraus
 * ist. Nur lesend (ADR 0016, Zweck „Zustand“); alles beginnt
 * mit einem frischen `git worktree list` wie beim Aufräumen. Was Git zu einem
 * Teil nicht lesbar sagt, fehlt einzeln (`null`); nur ohne Worktree gibt es
 * einen Grund statt der Ansicht.
 */
import {
  changedFilesOf,
  commitLogOf,
  MAX_DETAIL_FILES,
  uncommittedOf,
  type WorktreeDetails,
  type WorktreeDetailsReason
} from '../../shared/git/worktree-details'
import { commitCountOf, type WorktreeEntry } from '../../shared/git/worktree-output'
import { startsProgram } from '../../shared/explorer/explorer-open'
import { containsPath, isRelativeInside } from '../../shared/path-containment'
import type { GitCli } from '../ports/git-cli'
import { findWorktree, type CleanUpSources } from './worktree-cleanup'
import type { ReviewSnapshot } from './review-diff'
import type { WorktreeMemory } from './worktree-memory'

type WorktreeDetailsResult = ({ ok: true } & WorktreeDetails) | { ok: false; reason: WorktreeDetailsReason }

/** Ohne Basis oder Spitze gibt es nichts dazwischen. */
const NO_RANGE = { ahead: null, commits: null, files: null, fileCount: 0 } as const

/** Was `git status` im Ordner sagt; `undefined`, wenn nichts Lesbares. */
async function statusIn(folder: string, cli: GitCli) {
  const run = await cli.status(folder)
  return 'reason' in run || run.exitCode !== 0 ? undefined : uncommittedOf(run.stdout)
}

/** Der Hauptordner (Q29): Er hat keine Basis, also nur, was offen ist. */
async function mainFolderDetails(environmentPath: string, cli: GitCli): Promise<WorktreeDetailsResult> {
  const status = await statusIn(environmentPath, cli)
  if (!status) return { ok: false, reason: 'git' }
  return {
    ok: true,
    ...NO_RANGE,
    uncommitted: status.files
  }
}

/**
 * Die offenen Dateien im Ordner des Worktrees; `null`, wenn Git nichts Lesbares
 * sagt. Fehlt der Ordner, startet kein `status` (Git scheiterte dort wie ein fehlendes Programm).
 */
export async function uncommittedIn(folder: string, { cli, files }: Pick<CleanUpSources, 'cli' | 'files'>) {
  if ((await files.kind(folder)) !== 'directory') return null
  return (await statusIn(folder, cli))?.files ?? null
}

/**
 * Woran gemessen wird: die Basis (wie beim Zustand die gemerkte, sonst der Branch
 * des Hauptordners) und der Branch, ohne Branch der Commit; ohne eines von beiden nichts.
 */
export function rangeOf(
  environmentPath: string,
  { main, entry }: { main: WorktreeEntry | undefined; entry: WorktreeEntry },
  memory: Pick<WorktreeMemory, 'recall'>
) {
  const base = memory.recall(environmentPath, entry.path, entry.branch).base ?? main?.branch
  const tip = entry.branch ?? entry.head
  return base && tip ? { base, tip } : undefined
}

/** Was zwischen Basis und Branch steht, aus dem Hauptordner; ohne Basis oder Spitze nichts davon. */
async function readRange(environmentPath: string, range: { base: string; tip: string } | undefined, cli: GitCli) {
  if (!range) return NO_RANGE
  const { base, tip } = range
  const [log, diff, ahead] = await Promise.all([
    cli.commitLog(environmentPath, base, tip),
    cli.changedFiles(environmentPath, base, tip),
    cli.countCommits(environmentPath, base, tip)
  ])
  const files = changedFilesOf(diff)
  return {
    commits: commitLogOf(log) ?? null,
    files: files?.slice(0, MAX_DETAIL_FILES) ?? null,
    fileCount: files?.length ?? 0,
    ahead: commitCountOf(ahead) ?? null
  }
}

/**
 * Die Ansicht des Worktrees `path`, oder mit `null` die des Hauptordners. Die
 * Basis wie beim Zustand: die gemerkte, sonst der Branch des Hauptordners;
 * ohne Branch misst sie am Commit.
 */
export async function worktreeDetails(
  environmentPath: string,
  path: string | null,
  sources: CleanUpSources,
  memory: Pick<WorktreeMemory, 'recall'>,
  remember?: (path: string, snapshot: ReviewSnapshot) => void
): Promise<WorktreeDetailsResult> {
  const { cli } = sources
  if (path === null) return mainFolderDetails(environmentPath, cli)
  const found = await findWorktree(environmentPath, path, sources)
  if ('reason' in found) return { ok: false, reason: found.reason }
  const { entry } = found
  const comparison = rangeOf(environmentPath, found, memory)
  const [uncommitted, range, id] = await Promise.all([
    uncommittedIn(entry.path, sources),
    readRange(environmentPath, comparison, cli),
    remember ? sources.files.directoryId(entry.path) : undefined
  ])
  remember?.(entry.path, {
    base: comparison?.base ?? null,
    branch: entry.branch ?? entry.head,
    files: range.files,
    uncommitted,
    id
  })
  return {
    ok: true,
    ...range,
    head: entry.head,
    uncommitted
  }
}

/** Als Datei, ohne Ausführrecht: Ob sie ein Programm startet, entscheidet hier allein der Name. */
const asDocument = (path: string) => ({ path, folder: false, executable: false })

/**
 * Die Datei `file` (relativ, mit `/`) im Worktree `worktree`, mit ihrem echten
 * Pfad; nichts, wenn sie den Worktree verließe, auch über einen Verweis.
 */
async function fileInside(
  worktree: string,
  file: string,
  { files, platform }: Pick<CleanUpSources, 'files' | 'platform'>
): Promise<{ target: string; real: string } | undefined> {
  if (!isRelativeInside(file)) return undefined
  const target = `${worktree}/${file}`
  const [real, root] = await Promise.all([files.realPath(target), files.realPath(worktree)])
  if (real === undefined || root === undefined || !containsPath(root, real, platform)) return undefined
  return { target, real }
}

/**
 * Die Datei `file` im Worktree `worktree` für die Vorschau, nur lesend
 * (worktree-management/16, Kriterium 6): auch Programmcode (`.ts`, `.py` …),
 * den das Programm des Systems nie öffnet. Nichts, wenn sie den Worktree verließe.
 */
export async function worktreeFileInside(
  worktree: string,
  file: string,
  sources: Pick<CleanUpSources, 'files' | 'platform'>
): Promise<string | undefined> {
  return (await fileInside(worktree, file, sources))?.target
}

/**
 * Die Datei `file` (relativ, mit `/`) im Worktree `worktree` zum Öffnen mit dem
 * Programm des Systems (worktree-management/16), sonst nichts: wenn sie den
 * Worktree verließe, auch über einen Verweis, und wenn das Öffnen ein Programm
 * starten könnte (Endung des Namens oder des Ziels, `startsProgram`). Anders
 * als der Explorer fragt die Ansicht dann nicht nach, sie öffnet nicht: Was ein
 * Agent im Worktree anlegt, startet ein Klick nie; solche Dateien zeigt die
 * Vorschau nur lesend (`worktreeFileInside`).
 */
export async function worktreeFileToOpen(
  worktree: string,
  file: string,
  sources: Pick<CleanUpSources, 'files' | 'platform'>
): Promise<string | undefined> {
  const found = await fileInside(worktree, file, sources)
  if (!found) return undefined
  return startsProgram('win32', asDocument(found.target), asDocument(found.real)) ? undefined : found.target
}
