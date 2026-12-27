/**
 * Die Quelle eines Imports mit `node:fs` lesen (Port `ports/markdown-source.ts`):
 * nur lesend, rekursiv die Dateien `*.md`, ohne die ausgeschlossenen Ordner,
 * ohne Verweisen zu folgen (auch keinem in einen Ordner: kein Kreis, nichts von
 * draußen). Die Wurzel selbst darf ein Verweis sein; sie kommt aus dem Ordnerdialog.
 */
import type { Dirent } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import { isAbsolute, join, resolve } from 'node:path'
import { compareText } from '../../../shared/util/compare'
import { decodeText } from '../../../shared/text-shape'
import { isSourceMarkdown, SKIPPED_SOURCE_FOLDERS } from '../../../shared/workflow/import/source'
import type {
  MarkdownSource,
  MarkdownSourceFile,
  MarkdownSourceLimits,
  MarkdownSourceRead,
  MarkdownSourceReason
} from '../../ports/markdown-source'
import { readBytesAt } from './read'
import { resolvedThroughLinks } from './real-folder'

const codeOf = (error: unknown): string | undefined => (error as NodeJS.ErrnoException | undefined)?.code

/** So viele Dateien liest der Adapter auf einmal. */
const PARALLEL = 16

interface Walk {
  /** `path` in NFC für das Ergebnis, `disk` so, wie das System den Namen liefert (unter macOS oft NFD). */
  found: { path: string; disk: string }[]
  skipped: MarkdownSourceRead['skipped']
  maxFiles: number
}

/** Die Einträge eines Ordners; ein Unterordner, der sich nicht lesen lässt, steht in der Liste. Die Quelle selbst wirft. */
async function entriesOf(relative: string, disk: string, state: Walk): Promise<Dirent[]> {
  try {
    return await readdir(disk, { withFileTypes: true })
  } catch (error) {
    if (!relative) throw error
    state.skipped.push({ path: relative, reason: 'failed' })
    return []
  }
}

/**
 * Merkt eine Datei: Markdown in `found`; einem Verweis folgt der Port nicht,
 * heißt er wie eine Markdown-Datei, steht er mit Grund in `skipped`.
 * Ohne Verweise: `isFile` ist bei einem Verweis falsch.
 */
function note(entry: Dirent, path: string, at: string, state: Walk): void {
  if (!isSourceMarkdown(entry.name)) return
  if (entry.isFile()) state.found.push({ path, disk: at })
  else if (entry.isSymbolicLink()) state.skipped.push({ path, reason: 'link' })
}

/** Sammelt die Markdown-Dateien unter `relative`; `false`, sobald es mehr als `maxFiles` sind. */
async function walk(relative: string, disk: string, state: Walk): Promise<boolean> {
  for (const entry of await entriesOf(relative, disk, state)) {
    const path = (relative ? `${relative}/${entry.name}` : entry.name).normalize('NFC')
    const at = join(disk, entry.name)
    // Ohne Verweise: `isDirectory` ist bei einem Verweis falsch.
    const folder = entry.isDirectory() && !SKIPPED_SOURCE_FOLDERS.includes(entry.name)
    if (folder && !(await walk(path, at, state))) return false
    note(entry, path, at, state)
    if (state.found.length > state.maxFiles) return false
  }
  return true
}

type ReadOne = MarkdownSourceRead['skipped'][number] | (MarkdownSourceFile & { size: number })

async function readOne({ path, disk }: Walk['found'][number], maxBytes: number): Promise<ReadOne> {
  const read = await readBytesAt(disk, maxBytes)
  if (read.kind !== 'bytes') return { path, reason: read.kind === 'tooLarge' ? 'too-large' : 'failed' }
  const text = decodeText(read.data)
  return text === undefined ? { path, reason: 'not-text' } : { path, text, size: read.data.length }
}

/** Liest die gefundenen Dateien; `too-large`, sobald sie zusammen mehr als `maxTotalBytes` sind. */
async function readFound(state: Walk, limits: MarkdownSourceLimits): Promise<MarkdownSourceFile[] | 'too-large'> {
  const files: MarkdownSourceFile[] = []
  let total = 0
  for (let start = 0; start < state.found.length; start += PARALLEL) {
    const batch = state.found.slice(start, start + PARALLEL)
    for (const one of await Promise.all(batch.map((found) => readOne(found, limits.maxFileBytes)))) {
      if ('reason' in one) {
        state.skipped.push(one)
        continue
      }
      total += one.size
      if (total > limits.maxTotalBytes) return 'too-large'
      files.push({ path: one.path, text: one.text })
    }
  }
  return files
}

/** Sammelt die Dateien unter der Quelle, oder warum es nicht ging. */
async function collect(folder: string, state: Walk): Promise<MarkdownSourceReason | undefined> {
  try {
    if (!(await stat(folder)).isDirectory()) return 'not-a-folder'
    return (await walk('', folder, state)) ? undefined : 'too-many'
  } catch (error) {
    return codeOf(error) === 'ENOENT' ? 'missing' : 'failed'
  }
}

export const nodeMarkdownSource: MarkdownSource = {
  async readMarkdown(folder: string, limits: MarkdownSourceLimits) {
    const state: Walk = { found: [], skipped: [], maxFiles: limits.maxFiles }
    const refused = await collect(folder, state)
    if (refused) return { reason: refused }
    const files = await readFound(state, limits)
    if (files === 'too-large') return { reason: files }
    return {
      files: files.sort((a, b) => compareText(a.path, b.path)),
      skipped: state.skipped.sort((a, b) => compareText(a.path, b.path))
    }
  },
  realFolder: (path: string) => (isAbsolute(path) ? resolvedThroughLinks(resolve(path)) : Promise.resolve(undefined))
}
