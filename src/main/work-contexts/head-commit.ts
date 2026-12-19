/**
 * Der Commit an `HEAD` einer Arbeitskopie für „Arbeitsstand aktualisieren“ (M15, Ticket 62), aus den
 * Dateien gelesen, ohne `git` zu starten und ohne Netzwerk. Ein Branch zeigt über seine Referenz im
 * eigenen oder gemeinsamen Git-Ordner oder über `packed-refs` auf den Commit. Was sich nicht eindeutig
 * lesen lässt, ergibt nichts.
 */
import path from 'node:path'
import { branchFromHead, isCommitHash, locateGit, looseRefPath, packedRefHash } from '../../shared/git/git-location'
import type { GitFiles } from '../ports/git-files'

type GitRead = Pick<GitFiles, 'kind' | 'readText'>

interface HeadCommit {
  hash: string
  branch?: string | undefined
}

/** Der Commit zu `ref` aus losen oder gepackten Referenzen. */
async function resolveRef(ref: string, dirs: readonly string[], files: GitRead, paths: path.PlatformPath) {
  for (const dir of dirs) {
    const loose = (await files.readText(looseRefPath(dir, ref, paths)))?.trim()
    if (loose && isCommitHash(loose)) return loose
  }
  for (const dir of dirs) {
    const packed = await files.readText(paths.join(dir, 'packed-refs'))
    const hash = packed === undefined ? undefined : packedRefHash(packed, ref)
    if (hash) return hash
  }
  return undefined
}

export async function readHeadCommit(
  start: string,
  files: GitRead,
  paths: path.PlatformPath = path
): Promise<HeadCommit | undefined> {
  try {
    const gitDir = (await locateGit(start, files, paths))?.gitDir
    if (!gitDir) return undefined
    const head = (await files.readText(paths.join(gitDir, 'HEAD')))?.trim()
    if (!head) return undefined
    if (isCommitHash(head)) return { hash: head }
    const ref = /^ref:[ \t]*(\S+)$/.exec(head)?.[1]
    if (!ref) return undefined
    const common = (await files.readText(paths.join(gitDir, 'commondir')))?.trim()
    const dirs = common ? [gitDir, paths.resolve(gitDir, common)] : [gitDir]
    const hash = await resolveRef(ref, dirs, files, paths)
    return hash ? { hash, branch: branchFromHead(head) } : undefined
  } catch {
    return undefined
  }
}
