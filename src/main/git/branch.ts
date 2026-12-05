/**
 * Liest den Branch eines Git-Repos aus dessen Dateien, ohne `git` zu starten.
 * Das spart einen Prozess und geht auch ohne installiertes Git.
 */
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'

/** Der Zugriff auf die Dateien außerhalb der App. */
export interface GitFiles {
  /** Ist der Pfad ein Ordner, eine Datei oder gibt es ihn nicht (oder nicht lesbar)? */
  kind(path: string): Promise<'directory' | 'file' | undefined>
  /** Der Text der Datei, oder nichts, wenn sie sich nicht lesen lässt. */
  readText(path: string): Promise<string | undefined>
}

export const nodeGitFiles: GitFiles = {
  async kind(entry) {
    try {
      const info = await stat(entry)
      return info.isDirectory() ? 'directory' : info.isFile() ? 'file' : undefined
    } catch {
      return undefined
    }
  },
  async readText(file) {
    try {
      // Nie größer als ein paar Zeilen. Mehr ist kein `HEAD`.
      return (await readFile(file, 'utf8')).slice(0, 4096)
    } catch {
      return undefined
    }
  }
}

const HEADS = 'refs/heads/'
const HASH = /^[0-9a-f]{40}([0-9a-f]{24})?$/i
const SHORT_HASH_LENGTH = 7

/** Der Git-Ordner des Repos, zu dem der Ordner gehört, wie bei VS Code von unten nach oben gesucht. */
async function findGitDir(
  start: string,
  files: GitFiles,
  paths: path.PlatformPath
): Promise<string | undefined> {
  for (let folder = start; ; ) {
    const dotGit = paths.join(folder, '.git')
    const kind = await files.kind(dotGit)
    if (kind === 'directory') return dotGit
    if (kind === 'file') {
      // Worktree oder Submodul: „gitdir: <Pfad>“, auch relativ zu diesem Ordner.
      const text = await files.readText(dotGit)
      const target = text?.match(/^gitdir:[ \t]*(.+?)[ \t]*$/m)?.[1]
      return target ? paths.resolve(folder, target) : undefined
    }
    const parent = paths.dirname(folder)
    if (parent === folder) return undefined
    folder = parent
  }
}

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
    const gitDir = await findGitDir(start, files, paths)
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
