/**
 * Liest den Branch eines Git-Repos aus dessen Dateien, ohne `git` zu starten.
 * Das spart einen Prozess und geht auch ohne installiertes Git.
 */
import path from 'node:path'
import { branchFromHead, locateGit } from '../../shared/git/git-location'
import type { GitFiles } from '../ports/git-files'

/**
 * Der Branch des Repos, zu dem `start` gehört. Ohne ausgecheckten Branch der
 * kurze Commit-Hash. Ist es kein Repo oder nicht lesbar: nichts.
 */
export async function readGitBranch(
  start: string,
  files: GitFiles,
  paths: path.PlatformPath = path
): Promise<string | undefined> {
  try {
    const gitDir = (await locateGit(start, files, paths))?.gitDir
    if (!gitDir) return undefined
    const head = await files.readText(paths.join(gitDir, 'HEAD'))
    return head === undefined ? undefined : branchFromHead(head)
  } catch {
    return undefined
  }
}

/**
 * Der volle HEAD des Ordners, sobald er feststeht: Mit Git-Sperre steht der Stand der Dateien noch nicht fest
 * (`undefined`); außerhalb eines Repositorys `null`. Die Inbox liest so den Stand ihres Ordners.
 */
export async function readSettledCheckout(start: string, files: GitFiles): Promise<string | null | undefined> {
  try {
    const found = await locateGit(start, files, path)
    if (!found) return null
    if (!found.gitDir) return undefined
    const [head, indexLock, headLock] = await Promise.all([
      files.readText(path.join(found.gitDir, 'HEAD')),
      files.kind(path.join(found.gitDir, 'index.lock')),
      files.kind(path.join(found.gitDir, 'HEAD.lock'))
    ])
    if (indexLock || headLock) return undefined
    return head?.trim() || undefined
  } catch {
    return undefined
  }
}
