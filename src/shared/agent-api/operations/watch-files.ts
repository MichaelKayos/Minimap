/** Ordner und Dateien einer Umgebung verfolgen und durchsuchen (dateien/97). Nur die Anzeige im Feld braucht ein Fenster. */
import * as v from 'valibot'
import { listing } from '../../file-list-schemas'
import { previewRead } from '../../file-preview-schemas'
import { fileSearchChunk, textSearchChunk, textSearchStart } from '../../file-search-schemas'
import { entry, filledEntry, paneId, requestId } from '../../util/value-schemas'
import { CREDENTIAL_WORDS, defineOperation } from '../define-operation'
import { windowReferenceSchema } from '../view'

const reading = { useCase: 'watch-files', access: 'see', effect: 'read', needsApp: true, reasons: {} } as const
const watching = { ...reading, kind: 'stream' } as const
const folder = v.omit(listing, ['revision'])
const file = v.strictObject({ path: filledEntry })
const content =
  'The path is relative to your environment. Text includes a hash and a truncation flag. Images are identified without bytes. Unavailable files have a reason. outside-scope: the path leads outside your environment. reply-too-large: the preview exceeds the response size limit. ' +
  CREDENTIAL_WORDS

export const fileWatchFolder = defineOperation({
  ...watching,
  id: 'files.watch-folder',
  input: v.strictObject({ path: entry }),
  snapshot: folder,
  change: folder,
  description:
    'Lists one folder of your environment and follows its changes. Use an empty string for the root. Each update replaces the listing. Missing entries mean the folder is unavailable.',
  example: { path: 'src' }
})

const fileRead = defineOperation({
  ...reading,
  id: 'files.read',
  input: file,
  output: previewRead,
  description: 'Reads a file once. ' + content,
  example: { path: 'README.md' }
})

const fileWatch = defineOperation({
  ...watching,
  id: 'files.watch',
  input: file,
  snapshot: previewRead,
  change: previewRead,
  description: 'Reads a file and sends the new content after each change. ' + content,
  example: { path: 'README.md' }
})

const searchId = v.optional(requestId)
const pieces =
  'The first chunk is the snapshot. Append later chunks until done. If you miss chunks, repeat the search. An optional searchId is echoed in every chunk.'
export const fileSearch = defineOperation({
  ...watching,
  id: 'files.search',
  input: v.strictObject({ searchId }),
  snapshot: fileSearchChunk,
  change: fileSearchChunk,
  description: 'Lists file paths in your environment, including ignored files. ' + pieces
})

export const fileSearchText = defineOperation({
  ...watching,
  id: 'files.search-text',
  input: v.strictObject({ searchId, query: textSearchStart.entries.query }),
  snapshot: textSearchChunk,
  change: textSearchChunk,
  description:
    'Searches file contents in your environment and returns matching lines. ' + pieces + ' ' + CREDENTIAL_WORDS,
  example: { query: 'TODO' }
})

export const fileShowPreview = defineOperation({
  ...reading,
  id: 'files.show-preview',
  access: 'view',
  effect: 'navigate',
  input: v.strictObject({
    slot: paneId,
    path: v.optional(entry),
    window: v.optional(windowReferenceSchema.entries.windowId)
  }),
  output: v.strictObject({}),
  reasons: { 'no-window': 'absent', 'not-visible': 'absent' },
  description:
    'Refreshes the file preview in a pane of a window of your environment. Without a window id, uses the last focused window. Only the window itself may change the file or omit the path to close the preview. No content is returned. no-window: no such window. not-visible: the pane does not show this file. ' +
    CREDENTIAL_WORDS,
  example: { slot: 'p1', path: 'README.md' }
})

export const fileWatches = [fileWatchFolder, fileRead, fileWatch, fileSearch, fileSearchText, fileShowPreview] as const
