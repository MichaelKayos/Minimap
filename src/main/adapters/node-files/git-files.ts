import { fileStamp, recoveryFolder, secureFile } from './recoverable-discard'
import { bareHead } from './bare-head'
/**
 * Adapter zum Port `ports/git-files.ts`: Dateien außerhalb der App mit `node:fs`.
 */
import { constants } from 'node:fs'
import { copyFile, rmdir, lstat, mkdir, readdir, readFile, realpath, stat } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { absolutePath, childEntry, ROOT_ENTRY } from '../../../shared/brands'
import { environmentFiles } from './text-files'
import { containsPath, isRelativeInside } from '../../../shared/path-containment'
import type { FileCopy, FileStart, GitFiles, PlainCopy, PreparationFiles, WorktreeFiles } from '../../ports/git-files'
import { pathPlatform } from '../platform'
import { decodeText } from '../../../shared/text-shape'
import { reviewPath } from '../../../shared/git/review-diff'
import { acquireIndex } from './commit-index'
import { readBytesAt, readTextAt } from './read'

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

/** Den kanonischen Elternordner prüfen und genau dort öffnen. Das letzte Glied
 * bleibt unaufgelöst, damit readBytesAt eine Verknüpfung am Dateinamen verweigert. */
async function textInside(root: string, relative: string, maxBytes: number) {
  const refused = { reason: 'unreadable' } as const
  if (!isRelativeInside(relative) || relative.endsWith('/')) return refused
  const path = join(root, relative)
  try {
    const [base, parent] = await Promise.all([realpath(root), realpath(dirname(path))])
    const target = join(parent, basename(path))
    if (!containsPath(base, parent, pathPlatform) || !containsPath(base, target, pathPlatform)) return refused
    const read = await readBytesAt(target, maxBytes)
    if (read.kind === 'tooLarge') return { reason: 'too-large' } as const
    if (read.kind !== 'bytes') return refused
    const text = decodeText(read.data)
    return text === undefined ? ({ reason: 'binary' } as const) : { text }
  } catch {
    return refused
  }
}

/** Der volle Pfad von `relative` in `root`, wenn sein Ordner auch hinter Verknüpfungen darin bleibt; die Datei selbst ist nicht geprüft. */
async function targetInside(root: string, relative: string): Promise<string | undefined> {
  if (!isRelativeInside(relative) || relative.endsWith('/')) return undefined
  const target = join(root, relative)
  try {
    const [realRoot, realDir] = await Promise.all([realpath(root), realpath(dirname(target))])
    return containsPath(realRoot, realDir, pathPlatform) ? target : undefined
  } catch {
    return undefined
  }
}

export const nodeGitFiles: GitFiles & WorktreeFiles & PreparationFiles = {
  async replaceConflict(root, path, before, after, validate) {
    const entry = childEntry(ROOT_ENTRY, ...path.split('/'))
    if (!entry || !(await targetInside(root, path))) return false
    const result = await environmentFiles.update(absolutePath(root), entry, async (current) => {
      if (current !== before || !(await validate())) return undefined
      return after
    })
    return !('reason' in result) && result.written
  },
  async detachModules(root) {
    if (pathPlatform !== 'win32') return true
    const modules = join(root, 'node_modules')
    try {
      if ((await lstat(modules)).isSymbolicLink()) await rmdir(modules)
      return true
    } catch (error) {
      return error instanceof Error && 'code' in error && error.code === 'ENOENT'
    }
  },
  acquireIndex,
  fileStamp,
  recoveryFolder,
  secureFile,
  bareHead,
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
  async mtime(file) {
    try {
      const info = await stat(file)
      return info.isFile() ? Math.floor(info.mtimeMs) : undefined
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
  readTextLimited(file, maxBytes) {
    return readTextAt(absolutePath(file), maxBytes)
  },
  async readTextInside(root, relative, maxBytes) {
    const target = await targetInside(root, relative)
    return target === undefined ? undefined : readTextAt(absolutePath(target), maxBytes)
  },
  async readStartInside(root, relative, maxBytes): Promise<FileStart | undefined> {
    const target = await targetInside(root, relative)
    // Einer Verknüpfung am Ende folgt `readBytesAt` nicht.
    const read = target === undefined ? undefined : await readBytesAt(target, maxBytes, { mode: 'start' })
    if (read?.kind !== 'bytes') return undefined
    if (read.data.includes(0)) return 'binary'
    const truncated = read.size > read.data.length
    // Wie die Ausgabe von `git`: Was kein UTF-8 ist, wird ein Ersatzzeichen; ein halbes Zeichen am Ende fällt weg.
    return { text: new TextDecoder().decode(read.data, { stream: truncated }), truncated }
  },
  async readReviewFile(root, relative, maxBytes) {
    if (!reviewPath(relative)) return { reason: 'unreadable' }
    return textInside(root, relative, maxBytes)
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
