import { remoteAddress } from './administration'
import { actionResources } from './action-resources'
import { repositoryScope, type HistoryScope, type Inspection, type Comparison } from '../../shared/git/explore'
import { pathsOf } from './worktree-diff'
import { isFullHash } from '../../shared/git/history'
import type { CommittedFile } from '../../shared/git/worktree-details'
import { stashStamp } from './panel-stash'
import { qualifyRemote } from './panel-delete'
/**
 * Was die Git-Leiste liest (git/06, ADR 0022): Änderungen im Arbeitsordner,
 * die Linie des aktuellen Branches mit dem, was ihre Merges hereinholten, die
 * Details eines Commits, die Stashes (git-integration/10) und den Diff einer
 * Datei. Nur lesend; jeder Befehl läuft im obersten Ordner des Checkouts, zu
 * dem die Umgebung gehört, denn Git nennt Pfade relativ dazu. Ohne Git, ohne Repo oder bei unlesbarer Ausgabe ein
 * Grund aus `GIT_BAR_REASONS`, nie eine Ausnahme.
 */
import { localBranchesOf, remoteBranchesOf, type BranchesInfo } from '../../shared/git/branches'
import { commitMessageOf, MAX_COMMIT_FILES, type CommitDetails } from '../../shared/git/commit-details'
import { addedFilePatch, cappedPatch, MAX_PATCH_BYTES } from '../../shared/git/diff-lines'
import type { GitBarReason, GitDiffTarget, GitPatch } from '../../shared/git/git-bar'
import { locateGit } from '../../shared/git/git-location'
import { remotesFromConfig, type GitSyncInfo } from '../../shared/git/remotes'
import { historyLogOf, isMerge, type History, type HistoryCommit, type LineCommit } from '../../shared/git/history'
import { stashFilesOf, stashListOf, type Stash, type StashFiles } from '../../shared/git/stashes'
import { workingStateOf, type WorkingState } from '../../shared/git/working-changes'
import { changedFilesOf } from '../../shared/git/worktree-details'
import { commitCountOf } from '../../shared/git/worktree-output'
import { entryInside, isRelativeInside, type PathPlatform } from '../../shared/path-containment'
import type { GitBarCli, GitCli, GitRun } from '../ports/git-cli'
import type { GitFiles } from '../ports/git-files'
import { displayedPush, firstPublication } from './panel-push'
import { commitReviewOf, stagedStamp } from './commit-review'
import { pathRulesFor } from '../platform'

/** Was die Leiste von außen braucht. */
export interface GitBarSources {
  cli: GitBarCli &
    Pick<
      GitCli,
      | 'status'
      | 'listIgnored'
      | 'publishedRefs'
      | 'changedFiles'
      | 'fileDiff'
      | 'countCommits'
      | 'pushRemotes'
      | 'pushConfig'
      | 'pushTargets'
      | 'pushUrls'
    >
  files: GitFiles
  /** Die Pfadregeln, nach denen der Checkout gesucht wird. */
  platform: PathPlatform
  /** Eine Textdatei an einem absoluten Pfad, höchstens `maxBytes`; nichts, wenn sie fehlt, zu groß oder kein Text ist. */
  readText(target: string, maxBytes: number): Promise<string | undefined>
  /** Eine Textdatei innerhalb von `root`, höchstens `maxBytes`; folgt keinen Verknüpfungen nach außen. */
  readInside?(root: string, relative: string, maxBytes: number): Promise<string | undefined>
}

type Answer<T> = ({ ok: true } & T) | { ok: false; reason: GitBarReason }

/** So viele Merges liest die Leiste gleichzeitig nach. */
const PARALLEL_MERGES = 4

/** Der Grund zu einem Lauf, der nichts Lesbares brachte: Git fehlt, oder es sagte etwas anderes. */
const reasonOf = (run: GitRun): GitBarReason => ('reason' in run && run.reason === 'missing' ? 'missing' : 'git')

/** Startet `read` im obersten Ordner; ohne Repo `no-repo`. */
async function inCheckout<T>(
  environment: string,
  { files, platform }: Pick<GitBarSources, 'files' | 'platform'>,
  read: (top: string, gitDir: string | undefined) => Promise<Answer<T>>
): Promise<Answer<T>> {
  const location = await locateGit(environment, files, pathRulesFor(platform)).catch(() => undefined)
  return location ? read(location.folder, location.gitDir) : { ok: false, reason: 'no-repo' }
}

/** Beim extern gestarteten Merge ist der Upstream nicht unbedingt der zusammengeführte Branch. */
async function mergeSubject(sources: GitBarSources, gitDir: string | undefined) {
  if (!gitDir || !sources.files.readTextInside) return
  if ((await sources.files.kind(pathRulesFor(sources.platform).join(gitDir, 'MERGE_HEAD'))) !== 'file') return
  const message = await sources.files.readTextInside(gitDir, 'MERGE_MSG', 65536)
  return message?.split(/\r?\n/, 1)[0]?.trim()
}

async function rebasePause(state: WorkingState, sources: GitBarSources, dir: string, status: string) {
  const read = sources.files.readTextInside
  if (!read || !(await read(dir, 'rebase-merge/stopped-sha', 128))) return
  const amend = await read(dir, 'rebase-merge/amend', 128)
  state.rebasePause = { split: !!state.head && amend?.trim() === state.head, stamp: stagedStamp(status) }
}
/** Branch, Upstream und die Dateien im Arbeitsordner mit ihren Zeilen. */
export function readWorkingState(environment: string, sources: GitBarSources): Promise<Answer<WorkingState>> {
  return inCheckout<WorkingState>(environment, sources, async (top, gitDir) => {
    const [status, staged, unstaged] = await Promise.all([
      sources.cli.status(top, 'removal'),
      sources.cli.workingFiles(top, true),
      sources.cli.workingFiles(top, false)
    ])
    if ('reason' in status || status.exitCode !== 0) return { ok: false, reason: reasonOf(status) }
    const state = workingStateOf(status.stdout, staged, unstaged)
    if (!state) return { ok: false, reason: 'git' }
    if (!state.branch && gitDir) await rebasePause(state, sources, gitDir, status.stdout)
    const subject = await mergeSubject(sources, gitDir)
    if (subject) state.mergeSubject = subject
    const review = await commitReviewOf(top, sources.files, sources.platform, state, status.stdout)
    if (!review) return { ok: true, ...state }
    if (state.upstream) {
      const push = await displayedPush(sources.cli, top, review.branch).catch(() => undefined)
      if (push) review.push = push
    } else {
      const first = await firstPublication(sources.cli, top, review.branch).catch(() => undefined)
      if (first) Object.assign(review, first)
    }
    return { ok: true, ...state, review }
  })
}

/** Was ein Merge hereinholte: die neuesten Commits und ihre Zahl; `null`, wenn Git nichts Lesbares sagt. */
async function mergedOf(top: string, commit: HistoryCommit, cli: GitBarSources['cli']): Promise<LineCommit> {
  if (!isMerge(commit)) return { ...commit, merged: null }
  const [base, tip] = commit.parents as [string, string]
  const [log, count] = await Promise.all([cli.mergedCommits(top, base, tip), cli.countCommits(top, base, tip)])
  const commits = historyLogOf(log)
  return { ...commit, merged: commits ? { commits, count: commitCountOf(count) ?? null } : null }
}

/** Je höchstens `PARALLEL_MERGES` gleichzeitig, in der Reihenfolge der Linie. */
async function inBatches<T, R>(items: readonly T[], map: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = []
  for (let at = 0; at < items.length; at += PARALLEL_MERGES)
    results.push(...(await Promise.all(items.slice(at, at + PARALLEL_MERGES).map(map))))
  return results
}

/** Die ersten `count` Commits der Linie, ob es ältere gibt, und an jedem Merge, was er hereinholte. */
export function readHistory(
  environment: string,
  count: number,
  sources: GitBarSources,
  scope?: HistoryScope
): Promise<Answer<History>> {
  return inCheckout<History>(environment, sources, async (top) => {
    const run = scope ? await sources.cli.history(top, count + 1, scope) : await sources.cli.history(top, count + 1)
    const commits = historyLogOf(run)
    if (!commits) return { ok: false, reason: reasonOf(run) }
    const line = scope
      ? commits.slice(0, count).map((commit) => ({ ...commit, merged: null }))
      : await inBatches(commits.slice(0, count), (commit) => mergedOf(top, commit, sources.cli))
    return { ok: true, line, more: commits.length > count }
  })
}

type InspectionText = { text: string; truncated: boolean; entry?: string }
type ComparisonResult = GitPatch & { base: string; tip: string; files: CommittedFile[]; fileCount: number }
async function resolveRevision(cli: GitBarCli, top: string, ref: string) {
  if (isFullHash(ref)) return ref
  const log = await cli.history(top, 1, { ...repositoryScope(), ref })
  return historyLogOf(log)?.[0]?.hash
}
/** Erst beide Spitzen festhalten. Die Liste bestimmt die erlaubten Pfade und bei Umbenennung den alten Namen. */
export function readComparison(
  environment: string,
  query: Comparison,
  sources: GitBarSources
): Promise<Answer<ComparisonResult>> {
  return inCheckout<ComparisonResult>(environment, sources, async (top) => {
    const { cli } = sources
    const [base, tip] = await Promise.all([resolveRevision(cli, top, query.base), resolveRevision(cli, top, query.tip)])
    if (!base || !tip) return { ok: false, reason: 'unknown' }
    const changes = changedFilesOf(await cli.changedFiles(top, base, tip, 'endpoints'))
    if (!changes) return { ok: false, reason: 'git' }
    const result = { base, tip, files: changes.slice(0, MAX_COMMIT_FILES), fileCount: changes.length }
    if (!query.path) return { ok: true, ...result, patch: '', truncated: false }
    const file = result.files.find((item) => item.path === query.path)
    if (!file) return { ok: false, reason: 'unknown' }
    const run = await cli.fileDiff(top, { base, branch: tip, endpoints: true }, pathsOf(file))
    if ('reason' in run || run.exitCode !== 0) return { ok: false, reason: reasonOf(run) }
    return { ok: true, ...result, ...cappedPatch(run.stdout) }
  })
}
function limitedText(text: string, separator: string): InspectionText {
  if (text.length <= MAX_PATCH_BYTES) return { text, truncated: false }
  const end = text.lastIndexOf(separator, MAX_PATCH_BYTES - 1)
  return { text: text.slice(0, end < 0 ? 0 : end + 1), truncated: true }
}

async function workingText(top: string, file: string, sources: GitBarSources) {
  if (!isRelativeInside(file) || file.endsWith('/')) return undefined
  const read = sources.readInside ?? sources.files.readTextInside
  return read?.(top, file, MAX_PATCH_BYTES)
}
/** Revisionsinhalte bleiben Daten. Die Arbeitskopie liest ausschließlich der begrenzte Dateizugriff. */
export function readInspection(
  environment: string,
  query: Inspection,
  sources: GitBarSources
): Promise<Answer<InspectionText>> {
  return inCheckout<InspectionText>(environment, sources, async (top) => {
    if (query.kind === 'address') {
      const url = await remoteAddress(sources.cli, top, query.remote)
      return url ? { ok: true, text: url, truncated: false } : { ok: false, reason: 'unknown' }
    }
    if (query.kind === 'working') {
      const text = await workingText(top, query.path, sources)
      if (text === undefined) return { ok: false, reason: 'unknown' }
      const entry = entryInside(environment, pathRulesFor(sources.platform).join(top, query.path), sources.platform)
      return { ok: true, text, truncated: false, ...(entry && { entry }) }
    }
    const run = await inspectionRun(sources.cli, top, query)
    if ('reason' in run || run.exitCode !== 0) return { ok: false, reason: reasonOf(run) }
    const paths = query.kind === 'tree' || query.kind === 'ignored'
    if (!paths && run.stdout.includes('\0')) return { ok: false, reason: 'unknown' }
    return { ok: true, ...limitedText(run.stdout, paths ? '\0' : '\n') }
  })
}

function inspectionRun(cli: GitBarSources['cli'], top: string, query: Inspection) {
  if (query.kind === 'ignored') return cli.listIgnored(top)
  if (query.kind === 'published') return cli.publishedRefs(top, query.hash)
  return cli.inspectRepository(top, query)
}
/** Nachricht und Dateien eines Commits; ein unbekannter Commit ist `git`. */
export function readCommit(environment: string, hash: string, sources: GitBarSources): Promise<Answer<CommitDetails>> {
  return inCheckout<CommitDetails>(environment, sources, async (top) => {
    const [messageRun, filesRun] = await Promise.all([
      sources.cli.commitMessage(top, hash),
      sources.cli.commitFiles(top, hash)
    ])
    const message = commitMessageOf(messageRun)
    const files = changedFilesOf(filesRun)
    if (!message || !files) return { ok: false, reason: reasonOf(message ? filesRun : messageRun) }
    return { ok: true, ...message, files: files.slice(0, MAX_COMMIT_FILES), fileCount: files.length }
  })
}

/** Eine neue Datei im Arbeitsordner, gelesen statt verglichen: Git kennt sie noch nicht. */
async function untrackedPatch(top: string, file: string, sources: GitBarSources): Promise<Answer<GitPatch>> {
  const text = await workingText(top, file, sources)
  return text === undefined ? { ok: false, reason: 'unknown' } : { ok: true, ...cappedPatch(addedFilePatch(text)) }
}

/** Der Diff einer Datei: aus einem Commit, vorgemerkt, geändert oder neu im Arbeitsordner. */
export function readPatch(
  environment: string,
  target: GitDiffTarget,
  sources: GitBarSources
): Promise<Answer<GitPatch>> {
  return inCheckout<GitPatch>(environment, sources, async (top) => {
    if (target.kind === 'untracked') return untrackedPatch(top, target.path, sources)
    const paths = target.from === null ? [target.path] : [target.path, target.from]
    // Ein Stash ist ein Commit: Sein Diff gegen den ersten Elter ist `git stash show -p`.
    const run =
      target.kind === 'commit' || target.kind === 'stash'
        ? await sources.cli.commitPatch(top, target.hash, paths)
        : await sources.cli.workingPatch(top, target.kind === 'staged', paths)
    if ('reason' in run || run.exitCode !== 0) return { ok: false, reason: reasonOf(run) }
    return { ok: true, ...cappedPatch(run.stdout) }
  })
}

/** Die Stashes, neueste zuerst (git-integration/10). */
export function readStashes(environment: string, sources: GitBarSources): Promise<Answer<{ stashes: Stash[] }>> {
  return inCheckout<{ stashes: Stash[] }>(environment, sources, async (top) => {
    const target = await actionResources(sources.files, pathRulesFor(sources.platform), sources.platform).resolve(top)
    const run = await sources.cli.stashList(top)
    const stashes = stashListOf(run)
    if (stashes?.length && typeof target !== 'string' && !('reason' in run)) {
      const proof = stashStamp(target, run.stdout)
      for (const item of stashes) item.proof = proof
    }
    return stashes ? { ok: true, stashes } : { ok: false, reason: reasonOf(run) }
  })
}

/**
 * Die Dateien eines Stashes: die verfolgten aus `git stash show`, die nicht
 * verfolgten (`untracked`, sein dritter Elter) aus `git show` dieses Commits.
 */
export function readStashFiles(
  environment: string,
  stash: Pick<Stash, 'hash' | 'untracked'>,
  sources: GitBarSources
): Promise<Answer<StashFiles>> {
  return inCheckout<StashFiles>(environment, sources, async (top) => {
    const [trackedRun, untrackedRun] = await Promise.all([
      sources.cli.stashFiles(top, stash.hash),
      stash.untracked === null ? undefined : sources.cli.commitFiles(top, stash.untracked)
    ])
    const tracked = changedFilesOf(trackedRun)
    const untracked = untrackedRun === undefined ? [] : changedFilesOf(untrackedRun)
    if (!tracked) return { ok: false, reason: reasonOf(trackedRun) }
    if (!untracked) return { ok: false, reason: reasonOf(untrackedRun!) }
    return { ok: true, ...stashFilesOf(tracked, untracked) }
  })
}

/** Größer ist keine `.git/config`. */
const CONFIG_MAX_BYTES = 256 * 1024

/**
 * Stand des letzten Fetch (`FETCH_HEAD` mtime) und bekannte Remotes aus
 * `.git/config` (git-integration/08, I7, I14). Rein lesend, ohne `git` zu starten.
 */
export async function readSyncInfo(environment: string, sources: GitBarSources): Promise<Answer<GitSyncInfo>> {
  const path = pathRulesFor(sources.platform)
  const location = await locateGit(environment, sources.files, path).catch(() => undefined)
  if (!location) return { ok: false, reason: 'no-repo' }
  const gitDir = location.gitDir
  if (!gitDir) return { ok: true, fetchedAt: null, remotes: [] }
  const [mtime, config, shallow] = await Promise.all([
    sources.files.mtime ? sources.files.mtime(path.join(gitDir, 'FETCH_HEAD')) : Promise.resolve(undefined),
    sources.readText(path.join(gitDir, 'config'), CONFIG_MAX_BYTES),
    sources.files.kind(path.join(gitDir, 'shallow'))
  ])
  return {
    ok: true,
    fetchedAt: mtime ?? null,
    ...(shallow === 'file' && { shallow: true as const }),
    remotes: config === undefined ? [] : remotesFromConfig(config)
  }
}

/** Lokale Branches und Branches auf `origin` (Stand des letzten Fetch, git-integration/11, I18). */
export function readBranches(environment: string, sources: GitBarSources): Promise<Answer<BranchesInfo>> {
  return inCheckout<BranchesInfo>(environment, sources, async (top) => {
    const [localRun, remoteRun] = await Promise.all([sources.cli.localBranches(top), sources.cli.remoteBranches(top)])
    const local = localBranchesOf(localRun)
    if (!local) return { ok: false, reason: reasonOf(localRun) }
    const remote = remoteBranchesOf(remoteRun)
    if (!remote) return { ok: false, reason: reasonOf(remoteRun) }
    const info: BranchesInfo = { local, ...remote }
    if (sources.files.bareHead) {
      const target = await actionResources(sources.files, pathRulesFor(sources.platform), sources.platform).resolve(top)
      if (typeof target !== 'string') await qualifyRemote(sources, target, info)
    }
    return { ok: true, ...info }
  })
}
