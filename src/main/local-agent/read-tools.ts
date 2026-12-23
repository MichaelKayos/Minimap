/**
 * Die lesenden eigenen Werkzeuge (G14): `read_file`, `list_dir` und `search`, ohne Freigabe. Alles geht über die
 * Ports; der Datei-Port löst jeden Pfad bei jedem Aufruf auf und weist draußen, auch über Verweise, ab (G4).
 */
import { childEntry, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type { FileReason } from '../../shared/file-problem'
import { OWN_TOOL_LIMITS, type ToolReason } from '../../shared/local-agent/tools'
import type { TextLineMatch } from '../../shared/text-search'
import type { EnvironmentFiles, FolderEntry } from '../ports/environment-files'
import type { TextSearch } from '../ports/text-search'
import { isIgnored, rulesFor } from './gitignore'
import { ownTool, said } from './own-tool'
import { entryOf, targetEntry } from './paths'
import { refusedStep, resultStep, type LocalTool, type ToolContext } from './registry'
import { numberedLines } from './text'

/** Liest nur den Ausschnitt (`readLines`): Auch eine große Datei gibt ihre Zeilen her (G14). */
export const readFileTool = (files: EnvironmentFiles): LocalTool =>
  ownTool('read_file', 'none', async ({ path, offset = 1, limit = OWN_TOOL_LIMITS.readLines }, context) => {
    const { folder } = context
    const entry = entryOf(folder, path, false)
    if (typeof entry !== 'string') return refusedStep(entry.reason)
    const count = Math.min(limit, OWN_TOOL_LIMITS.readLines)
    const range = await files.readLines(folder, entry, { from: offset, count })
    if ('reason' in range) return refusedStep(range.reason)
    const lines = numberedLines(range, offset, context.text)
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
  ownTool('list_dir', 'none', async ({ path = '' }, context) => {
    const { folder } = context
    const entry = entryOf(folder, path, true)
    if (typeof entry !== 'string') return refusedStep(entry.reason)
    const listed = await files.list(folder, entry, { links: true })
    if ('reason' in listed) return refusedStep(listReason(listed.reason))
    const found = await rulesFor(files, folder, entry)
    // Wer einen ignorierten Ordner ausdrücklich nennt, sieht ihn ganz.
    const lines = visible(entry, listed, entry && isIgnored(entry, true, found) ? [] : found)
    const shown = lines.slice(0, OWN_TOOL_LIMITS.listEntries)
    const more = lines.length - shown.length
    if (more > 0) shown.push(said(context, 'ollama.result.more-entries', { count: String(more) }))
    return resultStep({ text: shown.length ? shown.join('\n') : said(context, 'ollama.result.empty-folder') })
  })

const within = (scope: string, path: string): boolean => !scope || path === scope || path.startsWith(`${scope}/`)

/** Ein Treffer unter `real` als Pfad unter `scope`, dem Pfad des Modells; `real` ist `''` beim Arbeitsordner selbst. */
function renamed(scope: string, real: string, path: string): string {
  if (real === scope) return path
  const rest = real ? path.slice(real.length + 1) : path
  return rest ? `${scope}/${rest}` : scope
}

const matchLine = (match: TextLineMatch): string => `${match.path}:${match.line}: ${match.text.trim()}`

/**
 * Wo `scope` nach dem Auflösen aller Verweise liegt, als Eintrag im Arbeitsordner (G4): ripgrep folgt beim Gehen
 * keinem Verweis. Draußen: `outside`, nie eine Suche dort.
 */
async function realScope(files: EnvironmentFiles, folder: AbsolutePath, scope: EntryPath) {
  const resolved = await files.resolve(folder, scope)
  if (resolved.kind !== 'entry') return { reason: 'outside' as const }
  const real = targetEntry(folder, resolved.target)
  return real === undefined ? { reason: 'outside' as const } : { value: real }
}

/**
 * Sucht unter `real` (ganz bei `''`), behält, was darunter liegt, und nennt es unter `scope`, dem Pfad des Modells;
 * bricht nach `searchMatches` Treffern ab.
 */
async function collect(search: TextSearch, context: ToolContext, pattern: string, scope: EntryPath, real: string) {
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
        lineLength: OWN_TOOL_LIMITS.searchLineLength,
        ...(real && { scope: real })
      },
      (matches) => {
        for (const match of matches) {
          if (!within(real, match.path)) continue
          if (kept.length < OWN_TOOL_LIMITS.searchMatches)
            kept.push({ ...match, path: renamed(scope, real, match.path) })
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
    let real = ''
    if (scope) {
      const kind = await files.kind(context.folder, scope)
      if (typeof kind !== 'string') return refusedStep(kind.reason)
      const resolved = await realScope(files, context.folder, scope)
      if ('reason' in resolved) return refusedStep(resolved.reason)
      real = resolved.value
    }
    const { end, kept, more } = await collect(search, context, pattern, scope, real)
    if ('reason' in end) return refusedStep(end.reason === 'rg-missing' ? 'search-unavailable' : 'failed')
    if (kept.length === 0) return resultStep({ text: said(context, 'ollama.result.no-matches') })
    const lines = kept.map(matchLine)
    if (more) lines.push(said(context, 'ollama.result.stopped', { count: String(OWN_TOOL_LIMITS.searchMatches) }))
    return resultStep({ text: lines.join('\n') })
  })
