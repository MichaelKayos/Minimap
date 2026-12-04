/** Je Fenster höchstens eine laufende Dateiliste für die Suche. */
import type { WebContents } from 'electron'
import { search as contract } from '../../shared/contract/search'
import { publish } from '../ipc/publish'
import type { FileSearchChunk } from '../../shared/explorer'
import { timeOperation } from '../../shared/timing'
import { listFiles } from './file-list'
import { logError } from '../logger'
import { scopeOf, WindowPart, type Disposable } from '../ipc/window-scope'

/** Die laufende Dateiliste eines Fensters. Sie endet mit ihm. */
class SearchOfWindow implements Disposable {
  running: AbortController | undefined

  dispose(): void {
    this.running?.abort()
    this.running = undefined
  }
}

const searches = new WindowPart<SearchOfWindow>()

export function stopFileSearch(contents: WebContents): void {
  searches.find(scopeOf(contents))?.dispose()
}

/** Liest die Dateien neu und meldet sie in Stücken. Eine frühere Liste endet. */
export function startFileSearch(
  environmentPath: string,
  searchId: number,
  contents: WebContents
): void {
  const search = searches.of(scopeOf(contents), () => new SearchOfWindow())
  search.dispose()
  const controller = new AbortController()
  search.running = controller
  const send = (chunk: FileSearchChunk): void => publish(contents, contract.files, chunk)
  timeOperation('explorer.search-index', () => listFiles(environmentPath, (chunk) => send({ searchId, ...chunk }), {
    signal: controller.signal
  }))
    .catch((error: unknown) => logError(`Dateien von ${environmentPath}`, error))
    .finally(() => {
      if (search.running === controller) search.running = undefined
    })
}
