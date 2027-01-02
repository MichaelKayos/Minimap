/** Dateioperationen über den echten Diensten mit lokalem Editor und ohne Netz (dateien/93, 97). */
import { jsonEditor } from '@src/main/adapters/app-data/editor-profile'
import { platform } from '@src/main/adapters/platform'
import {
  createFileReading,
  createFileWatchings,
  createFileSearches,
  createTextSearches,
  createMarkdownIndexes
} from '@src/main/explorer'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import type { TextSearch } from '@src/main/ports/text-search'
import type { PreviewFields } from '@src/main/ports/preview-fields'
import { entryPath } from '@src/shared/brands'
import { memoryAppData } from './app-data'
import { fakeFileWatcher } from './file-watcher'

export const readingOver = (files: EnvironmentFiles, png?: Uint8Array) =>
  createFileReading({
    files,
    host: platform.id,
    editor: jsonEditor(memoryAppData().appData),
    rules: () => (png ? { 'example.org': 'allow' } : {}),
    imageNetwork: async () => (png ? { data: png, mimeType: 'image/png' } : { reason: 'blocked' })
  })

export function fileServicesOver(
  files: EnvironmentFiles,
  textSearch: TextSearch = { search: async () => ({ complete: true }) }
) {
  const parts = { files, textSearch, watcher: fakeFileWatcher(), log: { error: () => {} } }
  return {
    fileWatching: { create: createFileWatchings(parts) },
    fileSearch: { create: createFileSearches(parts) },
    textSearch: { create: createTextSearches(parts) },
    markdownIndex: { create: createMarkdownIndexes(parts) }
  }
}

export const fieldShowing = (path: string): PreviewFields => ({
  field: (root) => ({
    included: true,
    shown: () => ({ root, entry: entryPath(path), ticketCopy: false }),
    begin: () => () => true,
    show: () => {},
    showAgain: () => {}
  })
})
