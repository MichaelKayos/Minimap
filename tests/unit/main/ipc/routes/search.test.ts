import { expect, it, vi } from 'vitest'
import { search } from '@src/shared/contract/search'
import { absolutePath } from '@src/shared/brands'
import { TEXT_SEARCH_LIMITS } from '@src/shared/text-search'
import type { FileSearch, TextSearches } from '@src/main/ports/searches'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { routeSearch } from '@src/main/ipc/routes/search'
import { fileWindowGate } from '@tests/fakes/file-window-gate'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'
import { servicesOf } from '@tests/fakes/agent-board'
import { memoryFiles } from '@tests/fakes/memory-files'

const root = absolutePath('/projekte/minimap')
const input = { searchId: 4, query: 'suche' }

function route() {
  const page = fakePage(1)
  const home = fakePage(2)
  const registry = { environmentOf: (sender: Page) => (sender === home ? null : { path: root, name: 'minimap' }) }
  const log = { error: vi.fn() }
  const scopes = createConnectionScopes(log.error)
  const files = vi.fn<FileSearch['start']>(() => ({ dispose: vi.fn() }))
  const texts = vi.fn<TextSearches['start']>(() => ({ dispose: vi.fn() }))
  const end = vi.fn()
  const create = vi.fn(() => ({ for: () => ({ start: texts }), dispose: end }))
  const services = servicesOf({
    fileSearch: { create: () => ({ for: () => ({ start: files }) }) },
    textSearch: { create }
  })
  const harness = routeHarness((router) =>
    routeSearch(router, {
      gate: fileWindowGate({ files: memoryFiles({}), services }),
      registry,
      scopeOf: scopes.scopeOf
    })
  )
  return { harness, texts, files, scopes, page, home, create, end, registry }
}

it('startet die Textsuche im Ordner des Fensters und gibt nach dem letzten Stück die Umgebung frei', async () => {
  const { harness, texts, page, create, end } = route()
  harness.send(search.textStart, input, page)
  await vi.waitFor(() => expect(create).toHaveBeenCalledExactlyOnceWith(root))
  const [, request, emit] = texts.mock.calls[0]!
  expect(request).toEqual(input)
  const chunk = { searchId: 4, matches: [], done: false, truncated: false }
  emit(chunk)
  await vi.waitFor(() => expect(page.send).toHaveBeenCalledWith(search.text.channel, chunk))
  expect(end).not.toHaveBeenCalled()
  emit({ ...chunk, done: true })
  await vi.waitFor(() => expect(page.send).toHaveBeenLastCalledWith(search.text.channel, { ...chunk, done: true }))
  await vi.waitFor(() => expect(end).toHaveBeenCalledOnce())
})

it('startet auf der Startseite keine Suche', () => {
  const { harness, texts, files, home } = route()
  harness.send(search.textStart, input, home)
  harness.send(search.start, 1, home)
  expect(texts).not.toHaveBeenCalled()
  expect(files).not.toHaveBeenCalled()
})

it('weist eine leere oder zu lange Eingabe ab, bevor eine Suche startet', () => {
  const { harness, texts, page } = route()
  harness.send(search.textStart, { searchId: 1, query: '' }, page)
  harness.send(search.textStart, { searchId: 2, query: 'x'.repeat(TEXT_SEARCH_LIMITS.queryLength + 1) }, page)
  expect(texts).not.toHaveBeenCalled()
  expect(harness.log).toHaveBeenCalledTimes(2)
})

it('hält die Textsuche auch nach dem Wechsel auf die Startseite unabhängig von der Liste an', async () => {
  const { harness, texts, files, page, registry, end } = route()
  harness.send(search.textStart, input, page)
  harness.send(search.start, 3, page)
  const chunk = { searchId: 3, files: ['a.md'], done: false, truncated: false, unreadable: 0 }
  await vi.waitFor(() => expect(files).toHaveBeenCalledOnce())
  files.mock.calls[0]![2](chunk)
  await vi.waitFor(() => expect(page.send).toHaveBeenCalledWith(search.files.channel, chunk))
  registry.environmentOf = () => null
  harness.send(search.textStop, undefined, page)
  expect(texts.mock.results[0]!.value.dispose).toHaveBeenCalledOnce()
  expect(files.mock.results[0]!.value.dispose).not.toHaveBeenCalled()
  expect(end).not.toHaveBeenCalled()
  harness.send(search.stop, undefined, page)
  expect(files.mock.results[0]!.value.dispose).toHaveBeenCalledOnce()
  await vi.waitFor(() => expect(end).toHaveBeenCalledOnce())
})

it('ersetzt nur die Suche desselben Fensters und beendet beim Neuladen dessen neue Suche', async () => {
  const { harness, texts, page, scopes, end } = route()
  const other = fakePage(3)
  for (const [index, sender] of [page, other, page].entries()) {
    harness.send(search.textStart, input, sender)
    await vi.waitFor(() => expect(texts).toHaveBeenCalledTimes(index + 1))
  }
  const [first, second, third] = texts.mock.results.map((result) => result.value.dispose)
  expect(first).toHaveBeenCalledOnce()
  expect(second).not.toHaveBeenCalled()
  expect(third).not.toHaveBeenCalled()
  scopes.endScopeOf(page, 'reload')
  expect(third).toHaveBeenCalledOnce()
  expect(second).not.toHaveBeenCalled()
  scopes.endScopeOf(other)
  expect(second).toHaveBeenCalledOnce()
  await vi.waitFor(() => expect(end).toHaveBeenCalledOnce())
})

it('bestellt die Liste am Tor als Fenster ab, auch wenn der erste Stand noch aussteht', () => {
  const page = fakePage(7)
  const registry = { environmentOf: () => ({ path: root, name: 'minimap' }) }
  const scopes = createConnectionScopes(vi.fn())
  const subscribe = vi.fn(async () => ({ reason: 'outside-scope' as const }))
  const gate = { subscribe, answer: vi.fn() }
  const harness = routeHarness((router) => routeSearch(router, { registry, gate, scopeOf: scopes.scopeOf }))
  harness.send(search.start, 12, page)
  expect(subscribe).toHaveBeenCalledWith(
    expect.objectContaining({
      operation: 'files.search',
      input: { searchId: 12 },
      caller: { kind: 'owner', environment: root, window: page.id }
    })
  )
  harness.send(search.stop, undefined, page)
  expect(subscribe).toHaveBeenCalledWith(
    expect.objectContaining({ signal: expect.objectContaining({ aborted: true }) })
  )
})
