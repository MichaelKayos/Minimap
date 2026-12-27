/**
 * Was sich an einer Arbeitskopie für ihre Projektzuordnung beobachten lässt (Forschung 48):
 * echter Pfad und physische Identität des Ordners, dazu die des gemeinsamen Git-Ordners.
 * Gelesen aus den Dateien, ohne `git` zu starten und ohne etwas zu schreiben. Ein verknüpfter
 * Worktree zeigt mit `.git` auf seinen eigenen Git-Ordner, dessen Datei `commondir` auf den
 * gemeinsamen. Remote, Branch und HEAD spielen keine Rolle.
 */
import path from 'node:path'
import { locateGit } from '../../shared/git/git-location'
import type { CheckoutFacts } from '../../shared/work-contexts/binding'
import type { GitFiles, WorktreeFiles } from '../ports/git-files'

export type FactFiles = Pick<GitFiles, 'kind' | 'readText'> & Pick<WorktreeFiles, 'realPath' | 'directoryId'>

const unreadable: CheckoutFacts = { kind: 'unreadable' }

/** Der gemeinsame Git-Ordner zum Git-Ordner der Arbeitskopie. */
async function commonDirOf(gitDir: string | undefined, files: FactFiles, paths: path.PlatformPath) {
  if (!gitDir || (await files.kind(gitDir)) !== 'directory') return undefined
  const common = (await files.readText(paths.join(gitDir, 'commondir')))?.trim()
  return common ? paths.resolve(gitDir, common) : gitDir
}

/**
 * Die Fakten zum Ordner `start`; `undefined`, wenn es ihn nicht (mehr) gibt.
 * Ein Ordner ohne Repository ist sein eigener Anker.
 */
export async function checkoutFacts(
  start: string,
  files: FactFiles,
  paths: path.PlatformPath = path
): Promise<CheckoutFacts | undefined> {
  const real = await files.realPath(start)
  if (!real) return undefined
  const owner = await locateGit(real, files, paths)
  if (!owner) {
    const folder = await files.directoryId(real)
    return folder ? { kind: 'folder', path: real, folder, anchor: folder, anchorPath: real } : undefined
  }
  const common = await commonDirOf(owner.gitDir, files, paths)
  const anchorPath = common && (await files.realPath(common))
  if (!anchorPath) return unreadable
  const [folder, anchor] = await Promise.all([files.directoryId(owner.folder), files.directoryId(anchorPath)])
  if (!folder || !anchor) return unreadable
  return { kind: 'git', path: owner.folder, folder, anchor, anchorPath }
}
