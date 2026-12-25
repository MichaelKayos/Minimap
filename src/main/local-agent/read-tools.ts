/**
 * Die lesenden eigenen Werkzeuge (G14): `read_file`, `list_dir` und `search`, ohne Freigabe. Alles geht über die
 * Ports; der Datei-Port löst jeden Pfad bei jedem Aufruf auf und weist draußen, auch über Verweise, ab (G4).
 */
import { childEntry, type EntryPath } from '../../shared/brands'
import type { FileReason } from '../../shared/file-problem'
import { FOLDER_TOOL_LIMITS, folderReadTool, OWN_TOOL_LIMITS, type ToolReason } from '../../shared/local-agent/tools'
import type { TextLineMatch } from '../../shared/text-search'
import type { EnvironmentFiles, FolderEntry } from '../ports/environment-files'
import type { TextSearch, TextSearchEnd } from '../ports/text-search'
import { isIgnored, rulesFor } from './gitignore'
import { ownTool, said } from './own-tool'
import { entryIn } from './paths'
import { refusedStep, resultStep, type LocalTool } from './registry'
import { collect, foundStep, matchLine, searchPlace } from './search-place'
import { fitting, numberedLines } from './text'

/**
 * Liest nur den Ausschnitt (`readLines`): Auch eine große Datei gibt ihre Zeilen her (G14). `wide`: mit der weiteren
 * Grenze eines Agenten-Turns.
 */
export function readFileTool(files: EnvironmentFiles, wide = false): LocalTool {
  const most = wide ? FOLDER_TOOL_LIMITS.readLines : OWN_TOOL_LIMITS.readLines
  return ownTool(
    'read_file',
    'none',
    async ({ path, offset = 1, limit = most }, context) => {
      const { folder } = context
      const entry = entryIn(context, path)
      if (typeof entry !== 'string') return refusedStep(entry.reason)
      const range = await files.readLines(folder, entry, { from: offset, count: Math.min(limit, most) })
      if ('reason' in range) return refusedStep(range.reason)
      const lines = numberedLines(range, offset, context.text, context.maxChars)
      return typeof lines === 'string' ? resultStep({ text: lines }) : refusedStep(lines.reason)
    },
    wide ? folderReadTool : undefined
  )
}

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
  ownTool('list_dir', 'none', async ({ path = '' }, context) => {
    const { folder } = context
    const entry = entryIn(context, path, true)
    if (typeof entry !== 'string') return refusedStep(entry.reason)
    const listed = await files.list(folder, entry, { links: true })
    if ('reason' in listed) return refusedStep(listReason(listed.reason))
    const found = await rulesFor(files, folder, entry)
    // Wer einen ignorierten Ordner ausdrücklich nennt, sieht ihn ganz.
    const lines = visible(entry, listed, entry && isIgnored(entry, true, found) ? [] : found)
    const shown = fitting(lines.slice(0, OWN_TOOL_LIMITS.listEntries), context.maxChars)
    const more = lines.length - shown.length
    if (more > 0) shown.push(said(context, 'ollama.result.more-entries', { count: String(more) }))
    return resultStep({ text: shown.length ? shown.join('\n') : said(context, 'ollama.result.empty-folder') })
  })

/** Bricht die Suche nach `searchMatches` Treffern ab. */
export const searchTool = (files: EnvironmentFiles, search: TextSearch): LocalTool =>
  ownTool('search', 'none', async ({ pattern, path = '' }, context) => {
    const place = await searchPlace(files, context, path)
    if ('reason' in place) return refusedStep(place.reason)
    const { scope } = place
    const { end, kept, more } = await collect<TextLineMatch, TextSearchEnd>(
      { place, signal: context.signal, most: OWN_TOOL_LIMITS.searchMatches },
      (signal, found) =>
        search.search(
          {
            root: context.folder,
            query: pattern,
            signal,
            perFile: OWN_TOOL_LIMITS.searchPerFile,
            lineLength: OWN_TOOL_LIMITS.searchLineLength,
            ...(scope && { scope })
          },
          found
        )
    )
    if ('reason' in end) return refusedStep(end.reason === 'rg-missing' ? 'search-unavailable' : 'failed')
    return foundStep(context, kept.map(matchLine), more && OWN_TOOL_LIMITS.searchMatches)
  })
