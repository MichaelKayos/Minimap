/** Die Dateiliste einer Umgebung, je Abonnent neu mit seiner Sicht auf die Dateien (dateien/96). */
import type { AbsolutePath } from '../../shared/brands'
import { timeOperation } from '../../shared/util/timing'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { SharedService } from '../ports/environment-services'
import type { Logger } from '../ports/logger'
import type { FileSearch } from '../ports/searches'
import { listFiles } from './file-list'

/** Eine Instanz je Suchart und Umgebung. Ein spätes Ende darf nie den nächsten Lauf abmelden. */
export class SearchRuns implements Disposable {
  private readonly running = new Map<object, AbortController>()
  private readonly lifetime = new AbortController()
  readonly ended = this.lifetime.signal

  start(subscriber: object, run: (signal: AbortSignal) => Promise<void>): Disposable {
    if (this.ended.aborted) return { dispose: () => undefined }
    this.running.get(subscriber)?.abort()
    const controller = new AbortController()
    this.running.set(subscriber, controller)
    const forget = (): void => {
      if (this.running.get(subscriber) === controller) this.running.delete(subscriber)
    }
    void run(controller.signal).finally(forget)
    return {
      dispose: () => {
        forget()
        controller.abort()
      }
    }
  }

  dispose(): void {
    this.lifetime.abort()
    for (const controller of this.running.values()) controller.abort()
    this.running.clear()
  }
}

interface FileSearchParts {
  files: EnvironmentFiles
  log: Pick<Logger, 'error'>
}

export function createFileSearches({ files, log }: FileSearchParts) {
  return (environment: AbsolutePath): SharedService<FileSearch> => {
    const runs = new SearchRuns()
    return {
      for(viewer) {
        return {
          ended: runs.ended,
          start(subscriber, searchId, emit, wait) {
            return runs.start(subscriber, (signal) =>
              timeOperation('explorer.search-index', () =>
                listFiles(files, environment, (chunk) => emit({ searchId, ...chunk }), { signal, viewer, wait })
              ).catch((error: unknown) => {
                log.error(`Dateien von ${environment}`, error)
                if (!signal.aborted) emit({ searchId, files: [], done: true, truncated: true, unreadable: 1 })
              })
            )
          }
        }
      },
      dispose: () => runs.dispose()
    }
  }
}
