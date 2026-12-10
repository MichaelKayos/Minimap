/**
 * Adapter zum Port `ports/git-files.ts`: Dateien außerhalb der App mit `node:fs`.
 */
import { constants } from 'node:fs'
import { copyFile, lstat, mkdir, readdir, readFile, realpath, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { GitFiles, PlainCopy, PreparationFiles, WorktreeFiles } from '../../ports/git-files'

/** Größer ist keine Datei, die die Vorbereitung steuert. */
const CONFIG_LIMIT = 256 * 1024

/** Die Dateien unter `folder`, relativ zu `prefix`; Verknüpfungen und Sonderdateien fallen weg. */
async function filesUnder(folder: string, prefix: string, found: string[]): Promise<void> {
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const relative = prefix === '' ? entry.name : `${prefix}/${entry.name}`
    if (entry.isDirectory()) await filesUnder(join(folder, entry.name), relative, found)
    else if (entry.isFile()) found.push(relative)
  }
}

export const nodeGitFiles: GitFiles & WorktreeFiles & PreparationFiles = {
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
  },
  async copyFile(from, to) {
    try {
      await mkdir(dirname(to), { recursive: true })
      await copyFile(from, to)
      return true
    } catch {
      return false
    }
  },
  async readConfig(file) {
    try {
      const info = await stat(file)
      if (!info.isFile() || info.size > CONFIG_LIMIT) return undefined
      return await readFile(file, 'utf8')
    } catch {
      return undefined
    }
  },
  async listFiles(folder) {
    try {
      const found: string[] = []
      await filesUnder(folder, '', found)
      return found
    } catch {
      return undefined
    }
  },
  async copyPlainFile(from, to): Promise<PlainCopy> {
    try {
      if (!(await lstat(from)).isFile()) return 'skipped'
    } catch {
      return 'failed'
    }
    try {
      await mkdir(dirname(to), { recursive: true })
      await copyFile(from, to, constants.COPYFILE_EXCL)
      return 'copied'
    } catch (error) {
      return (error as NodeJS.ErrnoException).code === 'EEXIST' ? 'skipped' : 'failed'
    }
  }
}
