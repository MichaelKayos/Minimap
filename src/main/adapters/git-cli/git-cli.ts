/**
 * Adapter zum Port `ports/git-cli.ts`: die benannten Befehle (ADR 0016, 0017),
 * gestartet über die Plattform, die weiß, wo `git` liegt und wie es startet.
 */
import type { GitCli } from '../../ports/git-cli'
import type { HostPlatform } from '../../ports/host-platform'

/** Länger wartet niemand auf eine Zeile in der Statusleiste. */
const GIT_TIMEOUT_MS = 10_000

/** Nur lesen, nichts sperren (ADR 0017). */
const STATUS_ARGS = ['--no-optional-locks', 'status', '--porcelain=v2', '--branch', '-z'] as const

export function gitCliOn(platform: Pick<HostPlatform, 'runGit'>): GitCli {
  return {
    version: () => platform.runGit(['--version'], { timeoutMs: GIT_TIMEOUT_MS }),
    status: (folder) => platform.runGit(STATUS_ARGS, { cwd: folder, timeoutMs: GIT_TIMEOUT_MS })
  }
}
