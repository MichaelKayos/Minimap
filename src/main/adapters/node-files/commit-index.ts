import { constants } from 'node:fs'
import { copyFile, lstat, readFile, rename, unlink } from 'node:fs/promises'
import { join } from 'node:path'

async function identity(path: string) {
  const stat = await lstat(path, { bigint: true })
  if (stat.isSymbolicLink()) return
  return [stat.dev, stat.ino, stat.birthtimeNs].join(':')
}

async function finalize(index: string, directory: string, expected: string, original: Buffer, commit: boolean) {
  const lock = index + '.lock'
  try {
    if ((await identity(directory)) !== expected || !(await lstat(lock)).isFile()) return false
    // Bei Fremdänderung beide Fassungen zur Klärung stehen lassen.
    if (!(await lstat(index)).isFile() || !(await readFile(index)).equals(original)) return false
    if (commit) await rename(lock, index)
    else await unlink(lock)
    return true
  } catch {
    return false
  }
}

/** Git schreibt mit GIT_INDEX_FILE in die reservierte Kopie. Solange sie
 * besteht, verweigert Git konkurrierende Vormerkungen am gewöhnlichen Index.
 * Die erfolgreiche Kopie enthält auch die Änderungen der Projekt-Hooks. */
export async function acquireIndex(gitDir: string) {
  const index = join(gitDir, 'index')
  const path = index + '.lock'
  try {
    const directory = await identity(gitDir)
    if (!directory || !(await lstat(index)).isFile()) return
    const original = await readFile(index)
    await copyFile(index, path, constants.COPYFILE_EXCL)
    if (!(await readFile(path)).equals(original)) {
      if ((await identity(gitDir)) === directory) await unlink(path)
      return
    }
    return {
      path,
      finish: (commit: boolean) => finalize(index, gitDir, directory, original, commit)
    }
  } catch {
    // Insbesondere eine vorhandene fremde Sperre niemals entfernen.
    return
  }
}
