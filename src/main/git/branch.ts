/**
 * Liest den Branch eines Git-Repos aus dessen Dateien, ohne `git` zu starten.
 * Das spart einen Prozess und geht auch ohne installiertes Git.
 */
import path from 'node:path'
import { locateGit, nodeGitFiles, type GitFiles } from '../adapters/node-files/git-files'

export { nodeGitFiles, type GitFiles } from '../adapters/node-files/git-files'

const HEADS = 'refs/heads/'
const HASH = /^[0-9a-f]{40}([0-9a-f]{24})?$/i
const SHORT_HASH_LENGTH = 7

/**
 * Der Branch des Repos, zu dem `start` gehört. Ohne ausgecheckten Branch der
 * kurze Commit-Hash. Ist es kein Repo oder nicht lesbar: nichts.
 */
export async function readGitBranch(
  start: string,
  files: GitFiles = nodeGitFiles,
  paths: path.PlatformPath = path
): Promise<string | undefined> {
  try {
    const gitDir = (await locateGit(start, files, paths))?.gitDir
    if (!gitDir) return undefined
    const head = (await files.readText(paths.join(gitDir, 'HEAD')))?.trim()
    if (!head) return undefined
    const ref = head.match(/^ref:[ \t]*(.+)$/)?.[1]?.trim()
    if (ref) {
      const name = ref.startsWith(HEADS) ? ref.slice(HEADS.length) : ref
      return name || undefined
    }
    return HASH.test(head) ? head.slice(0, SHORT_HASH_LENGTH) : undefined
  } catch {
    return undefined
  }
}
