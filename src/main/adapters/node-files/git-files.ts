/**
 * Adapter zum Port `ports/git-files.ts`: Dateien außerhalb der App mit `node:fs`.
 */
import { constants } from 'node:fs'
import { copyFile, lstat, mkdir, readdir, readFile, realpath, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { containsPath } from '../../../shared/path-containment'
import type { FileCopy, GitFiles, PlainCopy, PreparationFiles, WorktreeFiles } from '../../ports/git-files'
import { pathPlatform } from '../platform'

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

/**
 * Bleibt das Ziel `to` im Worktree `root`, auch nach dem Auflösen von
 * Verknüpfungen? Geprüft am nächsten Ordner darüber, den es schon gibt, vor dem
 * Anlegen der übrigen (sonst legte `mkdir` sie hinter einer Verknüpfung an),
 * und an `to` selbst: Eine Verknüpfung dort folgte `copyFile` beim Ersetzen.
 */
async function landsInside(root: string, to: string): Promise<boolean> {
  const inside = containsPath(await realpath(root), await realpath(await nearestExisting(dirname(to))), pathPlatform)
  if (!inside) return false
  try {
    return !(await lstat(to)).isSymbolicLink()
  } catch {
    return true
  }
}

/** Der nächste Ordner von `folder` aufwärts, den es gibt. */
async function nearestExisting(folder: string): Promise<string> {
  for (let current = folder; ; current = dirname(current)) {
    try {
      await lstat(current)
      return current
    } catch (error) {
      if (dirname(current) === current) throw error
    }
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
  async directoryId(entry) {
    try {
      const info = await lstat(entry, { bigint: true })
      if (!info.isDirectory() || info.isSymbolicLink()) return undefined
      return [info.dev, info.ino, info.birthtimeNs].join(':')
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
  async copyFile(from, to, root): Promise<FileCopy> {
    try {
      if (!(await landsInside(root, to))) return 'outside'
      await mkdir(dirname(to), { recursive: true })
      await copyFile(from, to)
      return 'copied'
    } catch {
      return 'failed'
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
  async copyPlainFile(from, to, root): Promise<PlainCopy> {
    try {
      if (!(await lstat(from)).isFile()) return 'skipped'
      if (root !== undefined && !(await landsInside(root, to))) return 'skipped'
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
