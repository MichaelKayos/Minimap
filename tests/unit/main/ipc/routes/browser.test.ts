import { jsonWindowProfile } from '@src/main/adapters/app-data/window-profile'
import { describe, expect, it, vi } from 'vitest'
import { browser } from '@src/shared/contract/browser'
import { createGuestTabs, createSourceResolver } from '@src/main/chat-preview'
import { routeBrowser } from '@src/main/ipc/routes/browser'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { AppData } from '@src/main/ports/app-data'
import { windowConnectionId, type WindowConnection as Page } from '@src/main/ports/connection'
import type { AbsolutePath } from '@src/shared/brands'
import type { StoredBrowserTabs } from '@src/shared/browser'
import { fakeCaptureStore } from '@tests/fakes/capture-store'
import { FAKE_PAGE, fakeBrowserHost } from '@tests/fakes/browser-host'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { fakePage, type FakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const root = 'C:/Projekte/kunden' as AbsolutePath
const dev = { kind: 'url', origin: 'http://localhost:5173', route: '/' } as const

function memoryAppData(): AppData {
  const files = new Map<string, Record<string, unknown>>()
  return {
    removeHistoryVersion: vi.fn(),
    read: (file) => ({ ok: true, value: files.get(file) }),
    setKey(file, key, value) {
      const next = { ...files.get(file) }
      if (value === undefined) delete next[key]
      else next[key] = value
      files.set(file, next)
      return { ok: true }
    },
    update(file, change) {
      const next = change(files.get(file))
      if (next === undefined) return { ok: false, reason: 'unchanged' }
      files.set(file, next as Record<string, unknown>)
      return { ok: true }
    }
  }
}

/** Registrierte Dev-Herkünfte jeder Umgebung im Test; die Wurzel einer Datei je Prototyp. */
const registered = new Set(['http://localhost:5173', 'http://localhost:9999'])
const worktree = 'C:/Projekte/kunden-wt/feature'
/** Die Wurzel je Prototyp; ein Test ändert sie wie eine neue Zuordnung. */
const roots = new Map([['pr-wt', worktree]])

function setup(options: Parameters<typeof fakeBrowserHost>[0] = {}) {
  const host = fakeBrowserHost(options)
  const scopes = createConnectionScopes(vi.fn())
  const watcher = fakeFileWatcher()
  const captureStore = fakeCaptureStore()
  const appData = memoryAppData()
  const log = { error: vi.fn() }
  const studio = createGuestTabs({
    host,
    captureStore,
    tabStore: jsonWindowProfile(appData, log).tabs,
    scopeOf: scopes.scopeOf,
    log,
    watcher,
    resolve: createSourceResolver({
      // Fenster 3 zeigt keine Umgebung.
      environmentOf: (page) => (page.id === windowConnectionId(3) ? undefined : root),
      registeredOrigin: async (_environment, origin) => (registered.has(origin) ? {} : undefined),
      fileRoot: async (_environment, prototypeId) => roots.get(prototypeId ?? '') ?? root
    })
  })
  const route = routeHarness<Page>((router) =>
    routeBrowser(router, studio, {
      environmentOf: (page) => (page.id === windowConnectionId(1) ? ({ path: root } as never) : null)
    })
  )
  const snapshots = (page: FakePage) =>
    page.send.mock.calls.filter(([channel]) => channel === browser.snapshotChanged.channel).map(([, value]) => value)
  return { host, scopes, studio, route, snapshots, watcher, captureStore, appData, log }
}

describe('Browser-Tabs im Hauptprozess', () => {
  it('verwirft ein spätes Öffnen nach dem Ende des Fensterbereichs', async () => {
    const { studio, host, scopes } = setup()
    const owner = fakePage(1)
    const open = vi.spyOn(host, 'open')
    const opening = studio.openTab(owner, { tabId: 'late', source: dev })
    scopes.endScopeOf(owner)
    expect(await opening).toEqual({ reason: 'gone' })
    expect(open).not.toHaveBeenCalled()
    owner.isClosed = () => true
    expect(await studio.openTab(owner, { tabId: 'new', source: dev })).toEqual({ reason: 'gone' })
    expect(open).not.toHaveBeenCalled()
    studio.dispose()
  })
  it('öffnet bis zu acht Tabs je Fenster; der neunte ergibt limit (S14)', async () => {
    const { route } = setup()
    const page = fakePage(1)
    for (let n = 0; n < 8; n++)
      expect(await route.call(browser.openTab, { tabId: `t${n}`, source: dev }, page)).toEqual({ documentEpoch: 1 })
    expect(await route.call(browser.openTab, { tabId: 't8', source: dev }, page)).toEqual({ reason: 'limit' })
    expect(await route.call(browser.openTab, { tabId: 'u0', source: dev }, fakePage(2))).toEqual({ documentEpoch: 1 })
  })

  it('gibt einen Platz nach dem Schließen wieder frei', async () => {
    const { route, host } = setup()
    const page = fakePage(1)
    for (let n = 0; n < 8; n++) await route.call(browser.openTab, { tabId: `t${n}`, source: dev }, page)
    await route.call(browser.closeTab, { tabId: 't3' }, page)
    await route.call(browser.openTab, { tabId: 'neu', source: dev }, page)
    expect(host.tabs().find((tab) => tab.tabId === 'neu')?.slot).toBe(3)
  })

  it('weist Aufrufe an Tabs eines anderen Fensters ab', async () => {
    const { route, host } = setup()
    await route.call(browser.openTab, { tabId: 't1', source: dev }, fakePage(1))
    const stranger = fakePage(2)
    expect(await route.call(browser.navigate, { tabId: 't1', action: { kind: 'reload' } }, stranger)).toEqual({
      reason: 'gone'
    })
    expect(await route.call(browser.freeze, { tabId: 't1' }, stranger)).toEqual({ reason: 'gone' })
    await route.call(browser.closeTab, { tabId: 't1' }, stranger)
    expect(host.tabs()).toHaveLength(1)
  })

  it('lädt, geht zurück und vor, lädt neu und stoppt; der Stand nennt den Verlauf', async () => {
    const { route, snapshots } = setup()
    const page = fakePage(1)
    await route.call(browser.openTab, { tabId: 't1', source: dev }, page)
    expect(snapshots(page).at(-1)).toMatchObject({ guest: { canGoBack: false, canGoForward: false } })
    await route.call(browser.navigate, { tabId: 't1', action: { kind: 'load', source: { ...dev, route: '/b' } } }, page)
    expect(snapshots(page).at(-1)).toMatchObject({ guest: { url: 'http://localhost:5173/b', canGoBack: true } })
    expect(await route.call(browser.history, { tabId: 't1', direction: 'back' }, page)).toEqual({ documentEpoch: 3 })
    expect(snapshots(page).at(-1)).toMatchObject({ guest: { canGoBack: false, canGoForward: true } })
    expect(await route.call(browser.history, { tabId: 't1', direction: 'back' }, page)).toEqual({ reason: 'failed' })
    await route.call(browser.history, { tabId: 't1', direction: 'forward' }, page)
    expect(await route.call(browser.navigate, { tabId: 't1', action: { kind: 'reload' } }, page)).toEqual({
      documentEpoch: 5
    })
    await route.call(browser.navigate, { tabId: 't1', action: { kind: 'stop' } }, page)
    const seqs = snapshots(page).map((value) => (value as { seq: number }).seq)
    expect(seqs).toEqual([...seqs].sort((a, b) => a - b))
  })

  it('nimmt den Verlauf aus dem Gast: Nach einem Link in der Seite geht Zurück (design-studio/10)', async () => {
    const { route, host, snapshots } = setup()
    const page = fakePage(1)
    await route.call(browser.openTab, { tabId: 't1', source: dev }, page)
    host.follow('t1', { ...dev, route: '/kunden' })
    expect(snapshots(page).at(-1)).toMatchObject({
      guest: { documentEpoch: 2, url: 'http://localhost:5173/kunden', canGoBack: true, canGoForward: false }
    })
    expect(await route.call(browser.history, { tabId: 't1', direction: 'back' }, page)).toEqual({ documentEpoch: 3 })
    expect(snapshots(page).at(-1)).toMatchObject({ guest: { url: 'http://localhost:5173/', canGoForward: true } })
  })

  it('gibt abgewiesene Adressen und einen nicht erreichbaren Dev-Server als Grund zurück', async () => {
    const { route, host } = setup()
    const page = fakePage(1)
    host.reject((address) => address.kind === 'url' && address.origin === 'https://example.com', 'blocked-origin')
    host.reject((address) => address.kind === 'url' && address.origin === 'http://localhost:9999', 'failed')
    expect(
      await route.call(
        browser.openTab,
        { tabId: 'a', source: { kind: 'url', origin: 'https://example.com', route: '/' } },
        page
      )
    ).toEqual({ reason: 'blocked-origin' })
    expect(
      await route.call(
        browser.openTab,
        { tabId: 'b', source: { kind: 'url', origin: 'http://localhost:9999', route: '/' } },
        page
      )
    ).toEqual({ reason: 'failed' })
  })

  it('meldet Absturz, Esc und Schließen des Gastes nur dem eigenen Fenster', async () => {
    const { route, host, snapshots } = setup()
    const page = fakePage(1)
    const other = fakePage(2)
    await route.call(browser.openTab, { tabId: 't1', source: dev }, page)
    host.crash('t1')
    host.escape('t1')
    expect(snapshots(page).at(-1)).toMatchObject({ guest: { crashed: true } })
    expect(page.send).toHaveBeenCalledWith(browser.escape.channel, { tabId: 't1' })
    expect(other.send).not.toHaveBeenCalled()
  })

  it('meldet den Absturz, auch wenn CDP danach nicht mehr antwortet; Neuladen und Schließen gehen weiter', async () => {
    const { route, host, snapshots } = setup({ hangsAfterCrash: true })
    const page = fakePage(1)
    await route.call(browser.openTab, { tabId: 't1', source: dev }, page)
    route.send(browser.reportBounds, { tabId: 't1', generation: 1, rect: { x: 0, y: 0, width: 10, height: 10 } }, page)
    host.crash('t1')
    let answered = false
    void route.call(browser.freeze, { tabId: 't1' }, page).then(() => {
      answered = true
    })
    await new Promise((done) => setTimeout(done, 5))
    expect(answered).toBe(false)
    expect(snapshots(page).at(-1)).toMatchObject({ guest: { crashed: true } })
    expect(await route.call(browser.navigate, { tabId: 't1', action: { kind: 'reload' } }, page)).toEqual({
      documentEpoch: 2
    })
    expect(snapshots(page).at(-1)).toMatchObject({ guest: { crashed: false, documentEpoch: 2 } })
    await route.call(browser.closeTab, { tabId: 't1' }, page)
    expect(host.tabs()).toEqual([])
  })

  it('friert ein, verbirgt und taut auf in dieser Reihenfolge; die Aufnahme ist JPEG', async () => {
    const { route, host } = setup()
    const page = fakePage(1)
    await route.call(browser.openTab, { tabId: 't1', source: dev }, page)
    route.send(
      browser.reportBounds,
      { tabId: 't1', generation: 1, rect: { x: 0, y: 80, width: 600, height: 500 } },
      page
    )
    const frozen = await route.call(browser.freeze, { tabId: 't1' }, page)
    expect(frozen).toMatchObject({ frozenId: 'f1', documentEpoch: 1 })
    route.send(browser.hide, { tabId: 't1', frozenId: 'f1' }, page)
    route.send(browser.thaw, { tabId: 't1' }, page)
    expect(host.calls.filter((call) => !call.startsWith('open'))).toEqual(['freeze t1', 'hide t1 f1', 'thaw t1'])
  })

  it('nimmt eine Aufnahme eingefroren aus dem Bild, sichtbar über CDP, verborgen ohne Bild nicht; nur lokal je Umgebung (design-studio/14)', async () => {
    const { route, captureStore } = setup()
    const page = fakePage(1)
    await route.call(browser.openTab, { tabId: 't1', source: dev }, page)
    route.send(
      browser.reportBounds,
      { tabId: 't1', generation: 1, rect: { x: 0, y: 80, width: 600, height: 500 } },
      page
    )
    const area = { tabId: 't1', documentEpoch: 1, rect: { x: 10, y: 20, width: 100, height: 50 } }
    const visible = await route.call(browser.capture, area, page)
    expect(visible).toMatchObject({ documentEpoch: 1, rect: area.rect, size: { width: 200, height: 100 }, scale: 2 })
    const frozen = await route.call(browser.freeze, { tabId: 't1' }, page)
    route.send(browser.hide, { tabId: 't1', frozenId: 'frozenId' in frozen ? frozen.frozenId : '' }, page)
    expect(await route.call(browser.capture, area, page)).toHaveProperty('captureId')
    expect(captureStore.saved(root as never)).toHaveLength(2)
    // Ein Fenster ohne Umgebung hat keine Ablage.
    expect(await route.call(browser.capture, area, fakePage(2))).toEqual({ reason: 'unavailable' })
    route.send(browser.thaw, { tabId: 't1' }, page)
    route.send(browser.reportBounds, { tabId: 't1', generation: 2, shown: false }, page)
    expect(await route.call(browser.capture, area, page)).toMatchObject({ reason: expect.stringMatching(/hidden/u) })
  })

  it('markiert über Hit-Test, Elementliste und Anker mit der Generation des Bildes; ein neues Dokument ist veraltet (design-studio/13)', async () => {
    const { route, host } = setup()
    const page = fakePage(1)
    await route.call(browser.openTab, { tabId: 't1', source: dev }, page)
    const rect = { x: 0, y: 80, width: 864, height: 540 }
    route.send(browser.reportBounds, { tabId: 't1', generation: 1, rect, layout: { width: 1440, height: 900 } }, page)
    const frozen = await route.call(browser.freeze, { tabId: 't1' }, page)
    expect(frozen).toMatchObject({ documentEpoch: 1, viewport: { width: 1440, height: 900 } })
    const seen = { tabId: 't1', documentEpoch: 1 }
    expect(await route.call(browser.hover, { ...seen, point: { x: 10, y: 50 } }, page)).toEqual({
      backendNodeId: 2,
      box: { x: 0, y: 40, width: 200, height: 30 }
    })
    expect(await route.call(browser.pick, { ...seen, point: { x: 10, y: 10 } }, page)).toMatchObject({
      backendNodeId: 1,
      documentEpoch: 1,
      anchor: { role: 'button', name: 'Kunde anlegen', testId: 'create', viewport: { width: 1440, height: 900 } }
    })
    expect(await route.call(browser.candidates, seen, page)).toHaveLength(2)
    expect(await route.call(browser.pickNode, { ...seen, backendNodeId: 2 }, page)).toMatchObject({
      anchor: { role: 'searchbox' }
    })
    expect(await route.call(browser.pick, { ...seen, point: { x: 1, y: 1 } }, fakePage(2))).toEqual({ reason: 'gone' })
    route.send(browser.thaw, { tabId: 't1' }, page)
    await route.call(browser.navigate, { tabId: 't1', action: { kind: 'reload' } }, page)
    expect(await route.call(browser.pick, { ...seen, point: { x: 10, y: 10 } }, page)).toEqual({
      reason: 'stale-document'
    })
    expect(host.calls).toContain('hit t1 10,10')
  })

  it('findet die Ziele auf der Generation des Bildes wieder; verborgen ohne Box, veraltet nach Neuladen (design-studio/19)', async () => {
    const { route, host } = setup()
    const page = fakePage(1)
    await route.call(browser.openTab, { tabId: 't1', source: dev }, page)
    route.send(
      browser.reportBounds,
      { tabId: 't1', generation: 1, rect: { x: 0, y: 0, width: 800, height: 600 } },
      page
    )
    const seen = { tabId: 't1', documentEpoch: 1 }
    const facts = async (backendNodeId: number) => {
      const marked = await route.call(browser.pickNode, { ...seen, backendNodeId }, page)
      if ('reason' in marked) throw new Error(marked.reason)
      const { styles: _styles, keys, ...anchor } = marked.anchor
      return { ...anchor, pageKeys: keys }
    }
    const anchors = [await facts(1), { ...(await facts(2)), testId: undefined }]
    expect(await route.call(browser.reanchor, { ...seen, anchors }, page)).toMatchObject([
      { state: 'attached', hidden: false, candidates: [{ backendNodeId: 1, score: 100 }] },
      { state: 'suggested', candidates: [{ backendNodeId: 2 }] }
    ])
    host.setPage([{ ...FAKE_PAGE[0]!, hidden: true }, FAKE_PAGE[1]!])
    const [hidden] = (await route.call(browser.reanchor, { ...seen, anchors }, page)) as { hidden: boolean }[]
    expect(hidden).toMatchObject({ state: 'attached', hidden: true })
    expect(await route.call(browser.reanchor, { ...seen, anchors }, fakePage(2))).toEqual({ reason: 'gone' })
    expect(await route.call(browser.reanchor, { ...seen, anchors: [] }, page)).toEqual([])
    // Zwei Rückmeldungen am selben Element: Die Gruppe kommt durch den Vertrag, beide bleiben automatisch.
    const twice = [anchors[0]!, anchors[0]!].map((anchor, group) => ({ ...anchor, group }))
    const both = (await route.call(browser.reanchor, { ...seen, anchors: twice }, page)) as { state: string }[]
    expect(both.map((match) => match.state)).toEqual(['attached', 'attached'])
    // Ein bestätigtes Ziel ohne Schlüssel kommt mit `confirmed` durch den Vertrag und gilt als gefunden.
    const confirmed = [{ ...anchors[1]!, confirmed: true }]
    expect(await route.call(browser.reanchor, { ...seen, anchors: confirmed }, page)).toMatchObject([
      { state: 'attached', candidates: [{ backendNodeId: 2 }] }
    ])
    await route.call(browser.navigate, { tabId: 't1', action: { kind: 'reload' } }, page)
    expect(await route.call(browser.reanchor, { ...seen, anchors }, page)).toEqual({ reason: 'stale-document' })
    expect(host.calls.filter((call) => call === 'facts t1')).toHaveLength(4)
  })

  it('gibt die Layoutgröße eines Viewports mit dem Rechteck an den Host (design-studio/12)', async () => {
    const { route, host } = setup()
    const page = fakePage(1)
    await route.call(browser.openTab, { tabId: 't1', source: dev }, page)
    const rect = { x: 0, y: 80, width: 864, height: 540 }
    route.send(browser.reportBounds, { tabId: 't1', generation: 1, rect, layout: { width: 1440, height: 900 } }, page)
    expect(host.placements('t1')).toEqual([{ generation: 1, rect, layout: { width: 1440, height: 900 } }])
  })

  it('schließt die Gäste, wenn der Fensterbereich endet', async () => {
    const { route, host, scopes } = setup()
    const page = fakePage(1)
    await route.call(browser.openTab, { tabId: 't1', source: dev }, page)
    scopes.endScopeOf(page)
    await Promise.resolve()
    expect(host.calls).toContain('close-scope 1')
    expect(host.tabs()).toEqual([])
  })

  it('merkt die Tabs je Umgebung und gibt sie zurück; ein Fenster ohne Umgebung bekommt keine', async () => {
    const { route } = setup()
    const stored: StoredBrowserTabs = {
      tabs: [{ source: dev, prototypeId: 'pr-1', viewport: { preset: 'mobile' } }],
      active: 0,
      draft: { tab: { source: dev, prototypeId: 'pr-1', viewport: { preset: 'mobile' } }, text: 'Knopf größer' }
    }
    expect(await route.call(browser.save, stored, fakePage(1))).toBe(true)
    expect(await route.call(browser.restore, undefined, fakePage(1))).toEqual(stored)
    expect(await route.call(browser.restore, undefined, fakePage(2))).toEqual({ tabs: [], active: 0, draft: null })
  })

  it('lädt eine Dev-URL nur nach registrierter Herkunft; https, fremde Hosts und Fenster ohne Umgebung sind blockiert (S1)', async () => {
    const { route, host } = setup()
    const page = fakePage(1)
    const url = (origin: string) => ({ kind: 'url', origin, route: '/' }) as const
    for (const origin of [
      'http://localhost:5174',
      'http://127.0.0.1:5173',
      'https://localhost:5173',
      'https://example.com'
    ])
      expect(await route.call(browser.openTab, { tabId: 'x', source: url(origin) }, page), origin).toEqual({
        reason: 'blocked-origin'
      })
    expect(await route.call(browser.openTab, { tabId: 'x', source: dev }, fakePage(3))).toEqual({
      reason: 'blocked-origin'
    })
    expect(host.calls).toEqual([])
    await route.call(browser.openTab, { tabId: 't1', source: dev }, page)
    expect(
      await route.call(
        browser.navigate,
        { tabId: 't1', action: { kind: 'load', source: url('https://localhost:5173') } },
        page
      )
    ).toEqual({ reason: 'blocked-origin' })
    expect(host.calls).toEqual(['open t1'])
  })

  it('löst eine Datei gegen die Wurzel ihres Prototyps auf (S12) und meldet ihr Speichern gebündelt', async () => {
    vi.useFakeTimers()
    try {
      const { route, watcher, snapshots } = setup()
      const page = fakePage(1)
      const source = { kind: 'file', path: 'docs/kunden.html' } as const
      await route.call(browser.openTab, { tabId: 't1', source, prototypeId: 'pr-wt' }, page)
      expect(snapshots(page).at(-1)).toMatchObject({ guest: { url: 'docs/kunden.html' } })
      const watch = watcher.at(`${worktree}/docs`)!
      expect(watch.rule).toEqual({ depth: 0, keep: [{ depth: 0, name: 'kunden.html' }] })
      const changed = () => page.send.mock.calls.filter(([channel]) => channel === browser.sourceChanged.channel)
      watch.touch('kunden.html')
      await vi.advanceTimersByTimeAsync(100)
      watch.touch('kunden.html')
      await vi.advanceTimersByTimeAsync(100)
      expect(changed()).toEqual([])
      await vi.advanceTimersByTimeAsync(200)
      expect(changed()).toEqual([[browser.sourceChanged.channel, { tabId: 't1' }]])
      // Eine Dev-URL beobachtet keine Datei; Schließen beendet jede Beobachtung.
      await route.call(browser.navigate, { tabId: 't1', action: { kind: 'load', source: dev } }, page)
      expect(watch.closed).toBe(true)
      await route.call(browser.openTab, { tabId: 't2', source }, page)
      expect(watcher.at(`${root}/docs`)).toBeDefined()
      await route.call(browser.closeTab, { tabId: 't2' }, page)
      expect(watcher.at(`${root}/docs`)).toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })

  it('löst beim Neuladen die Wurzel neu auf: nach einer neuen Session im Worktree zeigt der Tab dessen Datei (S12)', async () => {
    const { route, watcher, host } = setup()
    const page = fakePage(1)
    const source = { kind: 'file', path: 'docs/kunden.html' } as const
    await route.call(browser.openTab, { tabId: 't1', source, prototypeId: 'pr-neu' }, page)
    const before = watcher.at(`${root}/docs`)!
    await route.call(browser.navigate, { tabId: 't1', action: { kind: 'reload' } }, page)
    expect(host.calls.at(-1)).toBe('navigate t1 reload')
    roots.set('pr-neu', worktree)
    try {
      expect(await route.call(browser.navigate, { tabId: 't1', action: { kind: 'reload' } }, page)).toHaveProperty(
        'documentEpoch'
      )
      expect(host.calls.at(-1)).toBe('navigate t1 load')
      expect(before.closed).toBe(true)
      expect(watcher.at(`${worktree}/docs`)).toBeDefined()
      await route.call(browser.navigate, { tabId: 't1', action: { kind: 'reload' } }, page)
      expect(host.calls.at(-1)).toBe('navigate t1 reload')
    } finally {
      roots.delete('pr-neu')
    }
  })

  it('weist eine Datei außerhalb der Umgebung und Nicht-HTML ab', async () => {
    const { route } = setup()
    const page = fakePage(1)
    for (const path of ['../geheim.html', 'notiz.txt'])
      expect(
        await route
          .call(browser.openTab, { tabId: 'f', source: { kind: 'file', path } }, page)
          .catch(() => 'abgewiesen'),
        path
      ).not.toHaveProperty('documentEpoch')
  })
})

it('bestätigt die Sicherung ohne offenen Tab und weist Schreibfehler und fremde Fassungen ab', async () => {
  const { route, appData, log } = setup()
  const page = fakePage(1)
  const stored: StoredBrowserTabs = {
    tabs: [],
    active: 0,
    draft: { tab: { source: dev, viewport: { preset: 'desktop' } }, text: 'Entwurf' }
  }
  expect(await route.call(browser.save, stored, fakePage(2))).toBe(false)
  expect(await route.call(browser.save, stored, page)).toBe(true)
  expect(await route.call(browser.restore, undefined, page)).toEqual(stored)
  const empty = { ...stored, draft: null }
  const write = vi.spyOn(appData, 'setKey')
  write.mockReturnValueOnce({ ok: false, reason: 'unsupported-version' })
  expect(await route.call(browser.save, empty, page)).toBe(false)
  expect(log.error).not.toHaveBeenCalled()
  write.mockReturnValueOnce({ ok: false, reason: 'io' })
  expect(await route.call(browser.save, empty, page)).toBe(false)
  expect(log.error).toHaveBeenCalledExactlyOnceWith('Browser-Tabs merken', 'io')
  expect(await route.call(browser.restore, undefined, page)).toEqual(stored)
  expect(await route.call(browser.save, empty, page)).toBe(true)
  expect(await route.call(browser.restore, undefined, page)).toEqual(empty)
})
