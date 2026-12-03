/** Je Fenster höchstens eine laufende Dateiliste für die Suche. */
import type { WebContents } from 'electron'
import { channels } from '../../shared/channels'
import type { FileSearchChunk } from '../../shared/explorer'
import { timeOperation } from '../performance'
import { listFiles } from './file-list'
import { logError } from '../logger'

const running = new Map<WebContents, AbortController>()

export function stopFileSearch(contents: WebContents): void {
  running.get(contents)?.abort()
  running.delete(contents)
}

/** Liest die Dateien neu und meldet sie in Stücken. Eine frühere Liste endet. */
export function startFileSearch(
  environmentPath: string,
  searchId: number,
  contents: WebContents
): void {
  stopFileSearch(contents)
  const controller = new AbortController()
  running.set(contents, controller)
  const send = (chunk: FileSearchChunk): void => contents.send(channels.fileList, chunk)
  timeOperation('explorer.search-index', () => listFiles(environmentPath, (chunk) => send({ searchId, ...chunk }), {
    signal: controller.signal
  }))
    .catch((error: unknown) => logError(`Dateien von ${environmentPath}`, error))
    .finally(() => {
      if (running.get(contents) === controller) running.delete(contents)
    })
}
