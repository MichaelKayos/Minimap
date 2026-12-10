/**
 * Adapter zum Port `ports/git-cli.ts`: die benannten Befehle (ADR 0016, 0017),
 * gestartet über die Plattform, die weiß, wo `git` liegt und wie es startet.
 */
import type { GitCli } from '../../ports/git-cli'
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

export function gitCliOn(platform: Pick<HostPlatform, 'runGit'>): GitCli {
  const inRepo = (repo: string, args: readonly string[], timeoutMs = GIT_TIMEOUT_MS) =>
    platform.runGit(args, { cwd: repo, timeoutMs })
  return {
    version: () => platform.runGit(['--version'], { timeoutMs: GIT_TIMEOUT_MS }),
    status: (folder) => platform.runGit(STATUS_ARGS, { cwd: folder, timeoutMs: GIT_TIMEOUT_MS }),
    head: (repo) => inRepo(repo, ['rev-parse', '--verify', '--quiet', 'HEAD']),
    currentBranch: (repo) => inRepo(repo, ['symbolic-ref', '--quiet', '--short', 'HEAD']),
    addWorktree: (repo, { path, branch, base }) =>
      inRepo(repo, [...WORKTREE, 'add', '--lock', '-b', branch, '--', path, base], WORKTREE_WRITE_TIMEOUT_MS),
    listWorktrees: (repo) => inRepo(repo, [...WORKTREE, 'list', '--porcelain']),
    countCommits: (repo, base, branch) => inRepo(repo, ['rev-list', '--count', `${base}..${branch}`, '--']),
    isMerged: (repo, branch, base) => inRepo(repo, ['merge-base', '--is-ancestor', branch, base]),
    unlockWorktree: (repo, path) => inRepo(repo, [...WORKTREE, 'unlock', '--', path]),
    removeWorktree: (repo, path) => inRepo(repo, [...WORKTREE, 'remove', '--', path], WORKTREE_WRITE_TIMEOUT_MS),
    deleteBranch: (repo, branch) => inRepo(repo, ['branch', '-d', '--', branch]),
    pruneWorktrees: (repo) => inRepo(repo, [...WORKTREE, 'prune'])
  }
}
