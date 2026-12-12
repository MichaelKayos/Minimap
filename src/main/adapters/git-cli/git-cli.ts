/**
 * Adapter zum Port `ports/git-cli.ts`: die benannten Befehle (ADR 0016, 0017),
 * gestartet über die Plattform, die weiß, wo `git` liegt und wie es startet.
 */
import { isSafeRefName } from '../../../shared/git/ref-name'
import { MAX_DETAIL_COMMITS } from '../../../shared/git/worktree-details'
import type { GitCli, GitRun } from '../../ports/git-cli'
import type { HostPlatform } from '../../ports/host-platform'

/** Länger wartet niemand auf eine Zeile in der Statusleiste. */
const GIT_TIMEOUT_MS = 10_000

/**
 * Anlegen und Entfernen schreiben einen ganzen Checkout, bei großen Repos und
 * Virenscannern unter Windows auch Minuten lang. Ein Abbruch mitten darin ließe
 * einen halben, gesperrten Worktree zurück; darum großzügig.
 */
const WORKTREE_WRITE_TIMEOUT_MS = 300_000

/** Nur lesen, nichts sperren (ADR 0017). */
const STATUS_ARGS = ['--no-optional-locks', 'status', '--porcelain=v2', '--branch', '-z'] as const

/**
 * Einstellungen nur für diesen Aufruf, nie in die Konfiguration geschrieben
 * (ADR 0016): lange Pfade unter Windows (anderswo bedeutungslos), für alle
 * Befehle, die Ordner von Worktrees anfassen.
 */
const WORKTREE = ['-c', 'core.longpaths=true', 'worktree'] as const

/** Ein voller Hash in Kleinbuchstaben, wie `worktree list` ihn nennt (SHA-1 oder SHA-256). */
const FULL_HASH = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/

/** Ein Name, den `git` als Option lesen könnte, startet kein `git` (`ref-name.ts`). */
const REFUSED: GitRun = { reason: 'refused' }

export function gitCliOn(platform: Pick<HostPlatform, 'runGit'>): GitCli {
  const inRepo = (repo: string, args: readonly string[], timeoutMs = GIT_TIMEOUT_MS) =>
    platform.runGit(args, { cwd: repo, timeoutMs })
  /** Wie `inRepo`, aber nur, wenn jeder Name von Branch, Basis oder Commit sicher ist. */
  const withRefs = (refs: readonly string[], run: () => Promise<GitRun>) =>
    refs.every(isSafeRefName) ? run() : Promise.resolve(REFUSED)
  return {
    version: () => platform.runGit(['--version'], { timeoutMs: GIT_TIMEOUT_MS }),
    status: (folder) => platform.runGit(STATUS_ARGS, { cwd: folder, timeoutMs: GIT_TIMEOUT_MS }),
    head: (repo) => inRepo(repo, ['rev-parse', '--verify', '--quiet', 'HEAD']),
    currentBranch: (repo) => inRepo(repo, ['symbolic-ref', '--quiet', '--short', 'HEAD']),
    listBranches: (repo) => inRepo(repo, ['for-each-ref', '--format=%(refname)', 'refs/heads']),
    addWorktree: (repo, { path, branch, base }, signal) =>
      withRefs([branch, base], () =>
        platform.runGit([...WORKTREE, 'add', '--no-track', '--lock', '-b', branch, '--', path, base], {
          cwd: repo,
          timeoutMs: WORKTREE_WRITE_TIMEOUT_MS,
          signal
        })
      ),
    listWorktrees: (repo) => inRepo(repo, [...WORKTREE, 'list', '--porcelain']),
    countCommits: (repo, base, branch) =>
      withRefs([base, branch], () => inRepo(repo, ['rev-list', '--count', `${base}..${branch}`, '--'])),
    committedPaths: (repo, base, branch, folder) =>
      withRefs([base, branch], () =>
        inRepo(repo, [
          '--literal-pathspecs',
          'diff',
          '--name-only',
          '-z',
          '--no-renames',
          `${base}...${branch}`,
          '--',
          folder
        ])
      ),
    commitLog: (repo, base, branch) =>
      withRefs([base, branch], () =>
        inRepo(repo, [
          'log',
          '--no-color',
          // `log.showSignature` in der Konfiguration schriebe sonst Zeilen von gpg in die Ausgabe.
          '--no-show-signature',
          '-z',
          `--max-count=${MAX_DETAIL_COMMITS}`,
          '--format=%H%x00%an%x00%at%x00%s',
          `${base}..${branch}`,
          '--'
        ])
      ),
    changedFiles: (repo, base, branch) =>
      withRefs([base, branch], () =>
        inRepo(repo, [
          'diff',
          '--no-color',
          '--no-ext-diff',
          '--no-textconv',
          '-z',
          '--raw',
          '--numstat',
          '-M',
          `${base}...${branch}`,
          '--'
        ])
      ),
    isMerged: (repo, branch, base) =>
      withRefs([branch, base], () => inRepo(repo, ['merge-base', '--is-ancestor', '--', branch, base])),
    sameContent: (repo, base, branch, paths) =>
      paths.length === 0
        ? Promise.resolve(REFUSED)
        : withRefs([base, branch], () =>
            inRepo(repo, [
              '--literal-pathspecs',
              'diff',
              '--quiet',
              '--no-ext-diff',
              '--no-textconv',
              base,
              branch,
              '--',
              ...paths
            ])
          ),
    unlockWorktree: (repo, path) => inRepo(repo, [...WORKTREE, 'unlock', '--', path]),
    lockWorktree: (repo, path) => inRepo(repo, [...WORKTREE, 'lock', '--', path]),
    removeWorktree: (repo, path) => inRepo(repo, [...WORKTREE, 'remove', '--', path], WORKTREE_WRITE_TIMEOUT_MS),
    // Nur für einen selbst halb angelegten Worktree ohne eigene Commits (worktree-management/17, Q42).
    forceRemoveWorktree: (repo, path) =>
      inRepo(repo, [...WORKTREE, 'remove', '--force', '--', path], WORKTREE_WRITE_TIMEOUT_MS),
    deleteBranch: (repo, branch) => withRefs([branch], () => inRepo(repo, ['branch', '-d', '--', branch])),
    // Nur für den halben oder eben abgebrochenen Worktree ohne Commits (Q40, Q42); wer ihn ruft, prüft das vorher.
    forceDeleteBranch: (repo, branch) => withRefs([branch], () => inRepo(repo, ['branch', '-D', '--', branch])),
    // Nur nach bestätigtem Squash-Merge und nur, wenn der Branch noch dort steht (Q37).
    deleteBranchAt: (repo, branch, tip) =>
      FULL_HASH.test(tip)
        ? withRefs([branch], () => inRepo(repo, ['update-ref', '--no-deref', '-d', '--', `refs/heads/${branch}`, tip]))
        : Promise.resolve(REFUSED),
    pruneWorktrees: (repo) => inRepo(repo, [...WORKTREE, 'prune']),
    listIgnored: (repo) =>
      inRepo(repo, [
        'ls-files',
        '--others',
        '--ignored',
        '--exclude-standard',
        '--directory',
        '--no-empty-directory',
        '-z'
      ])
  }
}
