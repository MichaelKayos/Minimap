/**
 * Die lesenden eigenen Werkzeuge (G14): `read_file`, `list_dir` und `search`, ohne Freigabe. Alles geht über die
 * Ports; der Datei-Port löst jeden Pfad bei jedem Aufruf auf und weist draußen, auch über Verweise, ab (G4).
 */
import { childEntry, type EntryPath } from '../../shared/brands'
import type { FileReason } from '../../shared/file-problem'
import { OWN_TOOL_LIMITS, type ToolReason } from '../../shared/local-agent/tools'
import type { TextLineMatch } from '../../shared/text-search'
import type { EnvironmentFiles, FolderEntry } from '../ports/environment-files'
import type { TextSearch } from '../ports/text-search'
import { isIgnored, rulesFor } from './gitignore'
import { ownTool, readEntry } from './own-tool'
import { entryOf } from './paths'
import { refusedStep, resultStep, type LocalTool, type ToolContext } from './registry'
import { numberedLines } from './text'

export const readFileTool = (files: EnvironmentFiles): LocalTool =>
  ownTool('read_file', 'none', async ({ path, offset, limit }, { folder }) => {
    const read = await readEntry(files, folder, path)
    if ('reason' in read) return refusedStep(read.reason)
    const lines = numberedLines(read.text, offset, limit)
    return typeof lines === 'string' ? resultStep({ text: lines }) : refusedStep(lines.reason)
  })

/** Ein Eintrag als Zeile: Ordner mit `/`; ein Verweis zählt wie sein Ziel, nur wenn es im Arbeitsordner liegt. */
function shownKind(entry: FolderEntry): 'file' | 'folder' | undefined {
  if (entry.kind === 'file' || entry.kind === 'folder') return entry.kind
  if (entry.kind === 'link' && typeof entry.link === 'object' && entry.link.where === 'inside') return entry.link.kind
  return undefined
}

/** Die Zeilen der Einträge, die `.gitignore` übrig lässt, ohne `.git`; Ordner zuerst, dann nach Namen. */
function visible(folder: EntryPath, listed: FolderEntry[], rules: Awaited<ReturnType<typeof rulesFor>>): string[] {
  const lines: string[] = []
  for (const item of listed) {
    const kind = shownKind(item)
    const child = childEntry(folder, item.name)
    if (!kind || !child || item.name === '.git' || isIgnored(child, kind === 'folder', rules)) continue
    lines.push(kind === 'folder' ? `${item.name}/` : item.name)
  }
  return lines.sort((a, b) => Number(!a.endsWith('/')) - Number(!b.endsWith('/')) || a.localeCompare(b))
}

const listReason = (reason: FileReason): ToolReason => (reason === 'not-a-file' ? 'not-a-folder' : reason)

export const listDirTool = (files: EnvironmentFiles): LocalTool =>
  ownTool('list_dir', 'none', async ({ path = '' }, { folder }) => {
    const entry = entryOf(folder, path, true)
    if (typeof entry !== 'string') return refusedStep(entry.reason)
    const listed = await files.list(folder, entry, { links: true })
    if ('reason' in listed) return refusedStep(listReason(listed.reason))
    const found = await rulesFor(files, folder, entry)
    // Wer einen ignorierten Ordner ausdrücklich nennt, sieht ihn ganz.
    const lines = visible(entry, listed, entry && isIgnored(entry, true, found) ? [] : found)
    const shown = lines.slice(0, OWN_TOOL_LIMITS.listEntries)
    if (lines.length > shown.length) shown.push(`(${lines.length - shown.length} more entries not shown)`)
    return resultStep({ text: shown.length ? shown.join('\n') : '(empty folder)' })
  })

const within = (scope: EntryPath, path: string): boolean => !scope || path === scope || path.startsWith(`${scope}/`)

const matchLine = (match: TextLineMatch): string => `${match.path}:${match.line}: ${match.text.trim()}`

/** Sucht im Arbeitsordner und behält, was unter `scope` liegt; bricht nach `searchMatches` Treffern ab. */
async function collect(search: TextSearch, context: ToolContext, pattern: string, scope: EntryPath) {
  const stop = new AbortController()
  const abort = (): void => stop.abort()
  context.signal?.addEventListener('abort', abort, { once: true })
  const kept: TextLineMatch[] = []
  let more = false
  try {
    const end = await search.search(
      {
        root: context.folder,
        query: pattern,
        signal: stop.signal,
        perFile: OWN_TOOL_LIMITS.searchPerFile,
        lineLength: OWN_TOOL_LIMITS.searchLineLength
      },
      (matches) => {
        for (const match of matches) {
          if (!within(scope, match.path)) continue
          if (kept.length < OWN_TOOL_LIMITS.searchMatches) kept.push(match)
          else more = true
        }
        if (more) stop.abort()
      }
    )
    return { end, kept, more }
  } finally {
    context.signal?.removeEventListener('abort', abort)
  }
}

export const searchTool = (files: EnvironmentFiles, search: TextSearch): LocalTool =>
  ownTool('search', 'none', async ({ pattern, path = '' }, context) => {
    const scope = entryOf(context.folder, path, true)
    if (typeof scope !== 'string') return refusedStep(scope.reason)
    if (scope) {
      const kind = await files.kind(context.folder, scope)
      if (typeof kind !== 'string') return refusedStep(kind.reason)
    }
    const { end, kept, more } = await collect(search, context, pattern, scope)
    if ('reason' in end) return refusedStep(end.reason === 'rg-missing' ? 'search-unavailable' : 'failed')
    if (kept.length === 0) return resultStep({ text: 'No matches.' })
    const lines = kept.map(matchLine)
    if (more) lines.push(`(stopped after ${OWN_TOOL_LIMITS.searchMatches} matches; narrow the pattern or path)`)
    return resultStep({ text: lines.join('\n') })
  })
