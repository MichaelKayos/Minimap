/**
 * Die Route der Release-Dateien (releases/03) auf dem echten Router: Eingaben, Ergebnisse und Stand in der Form des
 * Vertrags; ohne offenen Ordner `folder-not-open`, und nichts wird gelesen oder geschrieben.
 */
import { describe, expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { releases as contract } from '@src/shared/contract/releases'
import { routeReleases } from '@src/main/ipc/routes/releases'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createReleases } from '@src/main/releases'
import { fakePage } from '@tests/fakes/connection'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { memoryFiles } from '@tests/fakes/memory-files'
import { routeHarness } from '@tests/support/route-harness'

const NEW = { version: '0.1.0', name: 'Erstes', plannedReleaseDate: '2027-01-15' }

function setup(open: boolean) {
  const files = memoryFiles({})
  const watcher = fakeFileWatcher()
  const releases = createReleases({
    files,
    watcher,
    scopeOf: createConnectionScopes(vi.fn()).scopeOf,
    log: { error: vi.fn() },
    rootOf: async () => '.scratch',
    onBoard: () => ({ dispose() {} })
  })
  const environment = { path: absolutePath('/projekt'), name: 'projekt' }
  const registry = { environmentOf: () => (open ? environment : null) }
  const route = routeHarness((router) => routeReleases(router, { releases, registry }))
  return { files, watcher, route, page: fakePage(1) }
}

describe('Route der Release-Dateien', () => {
  it('ohne offenen Ordner: folder-not-open, nichts beobachtet und nichts geschrieben', async () => {
    const { files, watcher, route, page } = setup(false)
    route.send(contract.watch, undefined, page)
    expect(await route.call(contract.previewCreate, NEW, page)).toEqual({ reason: 'folder-not-open' })
    expect(await route.call(contract.create, NEW, page)).toEqual({ reason: 'folder-not-open' })
    const none = { reason: 'folder-not-open', fileName: null }
    expect(await route.call(contract.preview, [], page)).toEqual(none)
    expect(await route.call(contract.save, [], page)).toEqual({ ...none, written: [] })
    expect(watcher.watches).toEqual([])
    expect(files.contents().size).toBe(0)
  })

  it('beobachten, anlegen, Vorschau und Schreiben in der Form des Vertrags', async () => {
    const { route, watcher, page } = setup(true)
    expect(await route.call(contract.previewCreate, NEW, page)).toMatchObject({ fileName: '0.1.0.md' })
    expect(await route.call(contract.create, NEW, page)).toEqual({ ok: true, fileName: '0.1.0.md' })
    route.send(contract.watch, undefined, page)
    await vi.waitFor(() => expect(page.send).toHaveBeenCalledTimes(1))
    const [channel, value] = page.send.mock.calls[0] ?? []
    expect(channel).toBe('releases.state')
    const { files } = v.parse(contract.state.value, value)
    expect(files).toMatchObject([{ fileName: '0.1.0.md', read: { state: 'valid', release: { name: 'Erstes' } } }])

    const change = { fileName: '0.1.0.md', hash: files[0]?.hash ?? '', fields: { scope: [{ kind: 'epic', id: 'e' }] } }
    expect(await route.call(contract.preview, [change], page)).toMatchObject({ diffs: [{ fileName: '0.1.0.md' }] })
    expect(await route.call(contract.save, [change], page)).toEqual({ ok: true })
    expect(await route.call(contract.save, [change], page)).toMatchObject({ reason: 'changed', written: [] })

    route.send(contract.unwatch, undefined, page)
    expect(watcher.watches.every(({ closed }) => closed)).toBe(true)
  })

  it('ein unbekannter Wert kommt mit einem Grund zurück, eine fremde Form weist der Router ab', async () => {
    const { route, page } = setup(true)
    await route.call(contract.create, NEW, page)
    route.send(contract.watch, undefined, page)
    await vi.waitFor(() => expect(page.send).toHaveBeenCalledTimes(1))
    const hash = v.parse(contract.state.value, page.send.mock.calls[0]?.[1]).files[0]?.hash ?? ''
    const change = { fileName: '0.1.0.md', hash, fields: { scope: [{ kind: 'milestone', id: 'm' }] } }
    expect(await route.call(contract.save, [change], page)).toMatchObject({ reason: 'invalid-fields' })
    await expect(route.call(contract.save, 'alles' as never, page)).rejects.toThrow()
  })

  it('nur Fenster; nur Anlegen und Schreiben ändern etwas', () => {
    const { state, ...entries } = contract
    expect(state.role).toBe('state')
    expect(Object.values(entries).every(({ clients }) => clients.join() === 'window')).toBe(true)
    const writing = Object.entries(entries).filter(([, { reads }]) => !reads)
    expect(writing.map(([name]) => name)).toEqual(['create', 'save'])
  })
})
