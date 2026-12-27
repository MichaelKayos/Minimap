/**
 * Die Textsuche je Fenster (suche/06): höchstens eine laufende Suche, eine neue
 * bricht die alte ab. Treffer gehen gebündelt an die Oberfläche, spätestens
 * alle `CHUNK_MS` oder je `CHUNK_LINES` Zeilen; das letzte Stück hat `done`.
 * Nach `TEXT_SEARCH_LIMITS.total` Zeilen endet die Suche gekürzt.
 */
import type { AbsolutePath } from '../../shared/brands'
import { search as contract } from '../../shared/contract/search'
import { TEXT_SEARCH_LIMITS, type TextLineMatch, type TextSearchChunk } from '../../shared/text-search'
import type { Disposable } from '../ports/disposable'
import type { Logger } from '../ports/logger'
import type { Connection } from '../ports/connection'
import type { TextSearch } from '../ports/text-search'
import { publish } from '../page/publish'
import { WindowPart, type ScopeOf } from '../page/connection-scope'

/** Spätestens nach dieser Zeit kommt, was bis dahin gefunden ist. */
export const CHUNK_MS = 100
const CHUNK_LINES = 100

/** Die laufende Textsuche eines Fensters. Sie endet mit ihm. */
class TextSearchOfWindow implements Disposable {
  running: AbortController | undefined

  dispose(): void {
    this.running?.abort()
    this.running = undefined
  }
}

/** Was die Oberfläche zum Start schickt. */
interface TextSearchStart {
  searchId: number
  query: string
}

/** Die Grenzen, die die Suche je Fenster braucht; Tests geben kleinere. */
type Limits = { perFile: number; lineLength: number; total: number }

/** Die Textsuche je Fenster mit dem Port `TextSearch`; der Zusammenbau baut sie einmal. */
export function createTextSearch(port: TextSearch, limits: Limits = TEXT_SEARCH_LIMITS) {
  const searches = new WindowPart<TextSearchOfWindow>()

  function stopTextSearch(contents: Connection, scopeOf: ScopeOf): void {
    searches.find(scopeOf(contents))?.dispose()
  }

  function startTextSearch(
    root: AbsolutePath,
    { searchId, query }: TextSearchStart,
    contents: Connection,
    scopeOf: ScopeOf,
    log: Pick<Logger, 'error'>
  ): void {
    const search = searches.of(scopeOf(contents), () => new TextSearchOfWindow())
    search.dispose()
    const controller = new AbortController()
    search.running = controller
    const { signal } = controller
    let waiting: TextLineMatch[] = []
    let count = 0
    let truncated = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const send = (chunk: Omit<TextSearchChunk, 'searchId'>): void =>
      publish(contents, contract.text, { searchId, ...chunk })
    const flush = (): void => {
      clearTimeout(timer)
      timer = undefined
      if (!waiting.length) return
      send({ matches: waiting, done: false, truncated: false })
      waiting = []
    }
    const found = (matches: readonly TextLineMatch[]): void => {
      if (signal.aborted) return
      const room = limits.total - count
      waiting.push(...matches.slice(0, room))
      count += Math.min(room, matches.length)
      if (matches.length > room) {
        truncated = true
        // Genug: ripgrep endet, das letzte Stück sagt `truncated`.
        controller.abort()
      }
      if (waiting.length >= CHUNK_LINES) flush()
      else timer ??= setTimeout(flush, CHUNK_MS)
    }
    port
      .search({ root, query, signal, perFile: limits.perFile, lineLength: limits.lineLength }, found)
      .then(
        (end) => {
          clearTimeout(timer)
          // Abgebrochen von außen (gestoppt oder ersetzt): Diese Suche meldet nichts mehr.
          if (search.running !== controller) return
          const failure = 'reason' in end ? end.reason : undefined
          send({ matches: waiting, done: true, truncated, ...(failure && { failure }) })
        },
        (error: unknown) => {
          clearTimeout(timer)
          log.error(`Textsuche in ${root}`, error)
          if (search.running === controller) send({ matches: [], done: true, truncated: false, failure: 'failed' })
        }
      )
      .finally(() => {
        if (search.running === controller) search.running = undefined
      })
  }

  return { startTextSearch, stopTextSearch }
}

export type TextSearches = ReturnType<typeof createTextSearch>
