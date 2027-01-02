/**
 * Die Textsuche je Abonnent (dateien/96). Treffer gehen gebündelt an ihn, nach
 * `CHUNK_MS` oder je `CHUNK_LINES` Zeilen. Das letzte Stück hat `done`.
 */
import { isOwner } from '../../shared/agent-api/caller'
import type { AbsolutePath } from '../../shared/brands'
import { TEXT_SEARCH_LIMITS, type TextLineMatch, type TextSearchChunk } from '../../shared/text-search'
import { projectFileView } from '../ports/data-folder'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { ServiceViewer, SharedService } from '../ports/environment-services'
import type { Logger } from '../ports/logger'
import type { TextSearches } from '../ports/searches'
import type { TextSearch } from '../ports/text-search'
import { SearchRuns } from './file-search'

export const CHUNK_MS = 100
const CHUNK_LINES = 100

interface TextSearchParts {
  files: EnvironmentFiles
  log: Pick<Logger, 'error'>
  textSearch: TextSearch
}

type Limits = { perFile: number; lineLength: number; total: number }

export function createTextSearches(parts: TextSearchParts, limits: Limits = TEXT_SEARCH_LIMITS) {
  return (environment: AbsolutePath): SharedService<TextSearches> => {
    const runs = new SearchRuns()
    return {
      for(viewer) {
        return {
          ended: runs.ended,
          start(subscriber, { searchId, query }, emit) {
            return runs.start(subscriber, (signal) =>
              search(parts, limits, environment, viewer, query, signal, (chunk) => emit({ searchId, ...chunk }))
            )
          }
        }
      },
      dispose: () => runs.dispose()
    }
  }
}

async function search(
  { files, log, textSearch }: TextSearchParts,
  limits: Limits,
  root: AbsolutePath,
  viewer: ServiceViewer,
  query: string,
  subscription: AbortSignal,
  send: (chunk: Omit<TextSearchChunk, 'searchId'>) => void
): Promise<void> {
  const failed = new AbortController()
  const signal = AbortSignal.any([subscription, failed.signal])
  const fail = (error: unknown): void => {
    if (signal.aborted) return
    failed.abort()
    log.error(`Textsuche in ${root}`, error)
    send({ matches: [], done: true, truncated: false, failure: 'failed' })
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  const clear = (): void => clearTimeout(timer)
  signal.addEventListener('abort', clear, { once: true })
  try {
    const seen = projectFileView(files, viewer)
    const rule = isOwner(viewer) ? undefined : seen.dataFolder
    const closed = rule && (await rule.closedUnder(root, viewer))
    if (signal.aborted) return
    const credential = rule?.credentialNames(viewer, { folder: root, projects: [root] })
    const confirmed = (matches: TextLineMatch[]) => (rule ? rule.confirmedFinds(seen, root, matches, signal) : matches)
    // An der Obergrenze endet nur ripgrep. Der Abonnent bekommt noch das letzte Stück.
    const limit = new AbortController()
    let waiting: TextLineMatch[] = []
    let count = 0
    let delivery = Promise.resolve()
    const flush = (): void => {
      clear()
      timer = undefined
      if (!waiting.length) return
      const batch = waiting
      waiting = []
      delivery = delivery
        .then(async () => {
          if (signal.aborted) return
          // ripgrep kann während der Suche durch einen ausgetauschten Verweis gelesen haben.
          const matches = await confirmed(batch)
          if (!signal.aborted && matches.length) send({ matches, done: false, truncated: false })
        })
        .catch(fail)
    }
    const found = (matches: readonly TextLineMatch[]): void => {
      if (signal.aborted || limit.signal.aborted) return
      for (const match of matches) {
        if (closed?.(match.path) || credential?.(match.path)) continue
        if (count === limits.total) {
          limit.abort()
          break
        }
        count++
        waiting.push(match)
      }
      if (waiting.length >= CHUNK_LINES) flush()
      else if (waiting.length) timer ??= setTimeout(flush, CHUNK_MS)
    }
    const end = await textSearch.search(
      {
        root,
        query,
        signal: AbortSignal.any([signal, limit.signal]),
        perFile: limits.perFile,
        lineLength: limits.lineLength
      },
      found
    )
    clear()
    await delivery
    if (signal.aborted) return
    const matches = await confirmed(waiting)
    const failure = 'reason' in end ? end.reason : undefined
    if (!signal.aborted) send({ matches, done: true, truncated: limit.signal.aborted, ...(failure && { failure }) })
  } catch (error) {
    fail(error)
  } finally {
    clear()
    signal.removeEventListener('abort', clear)
  }
}
