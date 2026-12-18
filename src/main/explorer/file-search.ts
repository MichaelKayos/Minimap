/** Je Fenster höchstens eine laufende Dateiliste für die Suche. */
import type { AbsolutePath } from '../../shared/brands'
import type { Connection } from '../ports/connection'
import { search as contract } from '../../shared/contract/search'
import { publish } from '../page/publish'
import type { FileSearchChunk } from '../../shared/explorer'
import { timeOperation } from '../../shared/util/timing'
import { createMarkdownSearch } from './markdown-index'
import { listFiles } from './file-list'
import type { Logger } from '../ports/logger'
import type { Disposable } from '../ports/disposable'
import { WindowPart, type ScopeOf } from '../page/connection-scope'
import type { EnvironmentFiles } from '../ports/environment-files'

/** Die laufende Dateiliste eines Fensters. Sie endet mit ihm. */
class SearchOfWindow implements Disposable {
  running: AbortController | undefined

  dispose(): void {
    this.running?.abort()
    this.running = undefined
  }
}

/** Die Dateiliste der Suche je Fenster: Der Zusammenbau baut das einmal, so teilen zwei Zusammenbauten keinen Teil (architecture/99). */
export function createFileSearch() {
  const searches = new WindowPart<SearchOfWindow>()

  function stopFileSearch(contents: Connection, scopeOf: ScopeOf): void {
    searches.find(scopeOf(contents))?.dispose()
  }

  /** Liest die Dateien neu und meldet sie in Stücken. Eine frühere Liste endet. */
  function startFileSearch(
    files: EnvironmentFiles,
    environmentPath: AbsolutePath,
    searchId: number,
    contents: Connection,
    scopeOf: ScopeOf,
    log: Pick<Logger, 'error'>
  ): void {
    const search = searches.of(scopeOf(contents), () => new SearchOfWindow())
    search.dispose()
    const controller = new AbortController()
    search.running = controller
    const send = (chunk: FileSearchChunk): void => publish(contents, contract.files, chunk)
    timeOperation('explorer.search-index', () =>
      listFiles(files, environmentPath, (chunk) => send({ searchId, ...chunk }), {
        signal: controller.signal
      })
    )
      .catch((error: unknown) => log.error(`Dateien von ${environmentPath}`, error))
      .finally(() => {
        if (search.running === controller) search.running = undefined
      })
  }

  return { stopFileSearch, startFileSearch, markdownOf: createMarkdownSearch() }
}

export type FileSearch = ReturnType<typeof createFileSearch>
