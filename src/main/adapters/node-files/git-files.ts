/**
 * Adapter zum Port `ports/git-files.ts`: Dateien außerhalb der App mit `node:fs`.
 */
import { readFile, realpath, stat } from 'node:fs/promises'
import type { GitFiles, WorktreeFiles } from '../../ports/git-files'

export const nodeGitFiles: GitFiles & WorktreeFiles = {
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
      // Nie größer als ein paar Zeilen. Mehr ist kein `HEAD` und keine `.git`-Datei.
      return (await readFile(file, 'utf8')).slice(0, 4096)
    } catch {
      return undefined
    }
  },
  async realPath(entry) {
    try {
      return await realpath(entry)
    } catch {
      return undefined
    }
  }
}
