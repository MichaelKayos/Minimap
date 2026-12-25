/**
 * Die Ordnerwerkzeuge eines Agenten-Turns (agent-inbox/17): lesen, auflisten, Dateien finden, Zeilen suchen und Bilder
 * ansehen, nur im Arbeitsordner und ohne Freigabe. Sie geben einem Anbieter, dessen eigenes Lesen sich nicht auf den
 * Ordner begrenzen lässt, was Claude Code mit Read, Glob und Grep hat. Codex bekommt sie über den MCP-Server „folder“
 * (`adapters/folder-tools/`); im Prozess gehen sie direkt an `createToolRegistry`.
 */
import type { Refused } from '../../shared/file-problem'
import { FOLDER_TOOL_LIMITS, type ToolReason } from '../../shared/local-agent/tools'
import type { TextLineMatch } from '../../shared/text-search'
import { sniffImageType } from '../../shared/workflow/images'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FolderSearch, FolderSearchEnd } from '../ports/folder-search'
import { ownTool } from './own-tool'
import { entryIn } from './paths'
import { listDirTool, readFileTool } from './read-tools'
import { refusedStep, resultStep, type LocalTool } from './registry'
import { collect, foundStep, matchLine, searchPlace } from './search-place'

interface FolderPorts {
  files: EnvironmentFiles
  search: FolderSearch
}

const SEARCH_REASONS = {
  'rg-missing': 'search-unavailable',
  'invalid-pattern': 'invalid-input',
  failed: 'failed'
} as const satisfies Record<Extract<FolderSearchEnd, Refused<string>>['reason'], ToolReason>

const findFilesTool = ({ files, search }: FolderPorts): LocalTool =>
  ownTool('find_files', 'none', async ({ pattern, path = '' }, context) => {
    const place = await searchPlace(files, context, path)
    if ('reason' in place) return refusedStep(place.reason)
    const { end, kept, more } = await collect<{ path: string }, FolderSearchEnd>(
      { place, signal: context.signal, most: FOLDER_TOOL_LIMITS.files },
      (signal, found) =>
        search.files(
          { root: context.folder, glob: pattern, signal, ...(place.scope && { scope: place.scope }) },
          (paths) => found(paths.map((item) => ({ path: item })))
        )
    )
    if ('reason' in end) return refusedStep(SEARCH_REASONS[end.reason])
    return foundStep(
      context,
      kept.map((item) => item.path),
      more && FOLDER_TOOL_LIMITS.files
    )
  })

const grepTool = ({ files, search }: FolderPorts): LocalTool =>
  ownTool('grep', 'none', async ({ pattern, path = '', glob, ignore_case: ignoreCase = false }, context) => {
    const place = await searchPlace(files, context, path)
    if ('reason' in place) return refusedStep(place.reason)
    const { end, kept, more } = await collect<TextLineMatch, FolderSearchEnd>(
      { place, signal: context.signal, most: FOLDER_TOOL_LIMITS.matches },
      (signal, found) =>
        search.lines(
          {
            root: context.folder,
            pattern,
            ignoreCase,
            glob,
            signal,
            perFile: FOLDER_TOOL_LIMITS.matchesPerFile,
            lineLength: FOLDER_TOOL_LIMITS.matchLineLength,
            ...(place.scope && { scope: place.scope })
          },
          found
        )
    )
    if ('reason' in end) return refusedStep(SEARCH_REASONS[end.reason])
    return foundStep(context, kept.map(matchLine), more && FOLDER_TOOL_LIMITS.matches)
  })

/** Der Typ kommt aus den ersten Bytes, nicht aus der Endung. */
const viewImageTool = ({ files }: FolderPorts): LocalTool =>
  ownTool('view_image', 'none', async ({ path }, context) => {
    const { folder } = context
    const entry = entryIn(context, path)
    if (typeof entry !== 'string') return refusedStep(entry.reason)
    const read = await files.readBytes(folder, entry, FOLDER_TOOL_LIMITS.imageBytes)
    if ('reason' in read) return refusedStep(read.reason)
    const mimeType = sniffImageType(read.data)
    if (!mimeType) return refusedStep('not-an-image')
    return resultStep({ text: entry, images: [{ mimeType, data: Buffer.from(read.data).toString('base64') }] })
  })

export const folderTools = (ports: FolderPorts): LocalTool[] => [
  readFileTool(ports.files, true),
  listDirTool(ports.files),
  findFilesTool(ports),
  grepTool(ports),
  viewImageTool(ports)
]
