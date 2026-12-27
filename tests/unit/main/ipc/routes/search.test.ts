import { expect, it, vi } from 'vitest'
import { search } from '@src/shared/contract/search'
import { absolutePath } from '@src/shared/brands'
import { TEXT_SEARCH_LIMITS } from '@src/shared/text-search'
import type { FileSearch, TextSearches } from '@src/main/explorer'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { ScopeOf } from '@src/main/page/connection-scope'
import { routeSearch } from '@src/main/ipc/routes/search'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'

const root = absolutePath('/projekte/minimap')
const inFolder = fakePage(1)
const onStartPage = fakePage(2)

function route() {
  const registry = { environmentOf: (page: Page) => (page === inFolder ? { path: root, name: 'minimap' } : null) }
  const scopeOf = vi.fn() as unknown as ScopeOf
  const log = { error: vi.fn() }
  const files = {} as EnvironmentFiles
  const searches: FileSearch = { markdownOf: vi.fn(), startFileSearch: vi.fn(), stopFileSearch: vi.fn() }
  const texts: TextSearches = { startTextSearch: vi.fn(), stopTextSearch: vi.fn() }
  const harness = routeHarness<Page>((router) => routeSearch(router, files, registry, scopeOf, log, searches, texts))
  return { harness, texts, scopeOf, log }
}

it('startet die Textsuche im Ordner des Fensters, mit Eingabe, Fenster, Scope und Protokoll (suche/06)', () => {
  const { harness, texts, scopeOf, log } = route()
  harness.send(search.textStart, { searchId: 4, query: 'suche' }, inFolder)
  expect(texts.startTextSearch).toHaveBeenCalledExactlyOnceWith(
    root,
    { searchId: 4, query: 'suche' },
    inFolder,
    scopeOf,
    log
  )
})

it('startet auf der Startseite keine Textsuche', () => {
  const { harness, texts } = route()
  harness.send(search.textStart, { searchId: 1, query: 'suche' }, onStartPage)
  expect(texts.startTextSearch).not.toHaveBeenCalled()
})

it('weist eine leere oder zu lange Eingabe ab, bevor eine Suche startet', () => {
  const { harness, texts } = route()
  harness.send(search.textStart, { searchId: 1, query: '' }, inFolder)
  harness.send(search.textStart, { searchId: 2, query: 'x'.repeat(TEXT_SEARCH_LIMITS.queryLength + 1) }, inFolder)
  expect(texts.startTextSearch).not.toHaveBeenCalled()
  expect(harness.log).toHaveBeenCalledTimes(2)
})

it('hält die Textsuche des Fensters an, auch auf der Startseite', () => {
  const { harness, texts, scopeOf } = route()
  harness.send(search.textStop, undefined, inFolder)
  harness.send(search.textStop, undefined, onStartPage)
  expect(texts.stopTextSearch).toHaveBeenNthCalledWith(1, inFolder, scopeOf)
  expect(texts.stopTextSearch).toHaveBeenNthCalledWith(2, onStartPage, scopeOf)
})
