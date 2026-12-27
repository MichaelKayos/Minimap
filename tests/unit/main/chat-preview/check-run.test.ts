/**
 * Die Schritte im Prüftab (design-studio/20) am Browser-Studio mit dem Fake-Host:
 * eigene Partition, zählt zu den 8 Tabs, Ausschnitt, Erwartung, Aufnahme mit
 * Beleg, Route und Klick erst nach der Prüfung direkt vor der Eingabe.
 */
import { describe, expect, it, vi } from 'vitest'
import { createGuestTabs, createSourceResolver } from '@src/main/chat-preview'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { AbsolutePath } from '@src/shared/brands'
import { fakeBrowserHost } from '@tests/fakes/browser-host'
import { CHECK_FIELDS as FIELDS } from '@tests/fakes/check-stack'
import { fakeCaptureStore } from '@tests/fakes/capture-store'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { fakePage } from '@tests/fakes/connection'

const root = 'C:/Projekte/kunden' as AbsolutePath
const dev = { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' } as const

async function checkTab() {
  const host = fakeBrowserHost()
  const studio = createGuestTabs({
    host,
    captureStore: fakeCaptureStore(),
    tabStore: { read: vi.fn(), save: vi.fn() },
    scopeOf: createConnectionScopes(vi.fn()).scopeOf,
    log: { error: vi.fn() },
    watcher: fakeFileWatcher(),
    resolve: createSourceResolver({
      environmentOf: () => root,
      registeredOrigin: async () => ({}),
      fileRoot: async () => root
    })
  })
  const owner = fakePage(1)
  await studio.openTab(owner, { tabId: 'c1', source: dev, check: true })
  studio.place(owner, 'c1', { generation: 1, rect: { x: 0, y: 0, width: 390, height: 844 } })
  const run = (tool: Parameters<typeof studio.runCheck>[2], input: object = {}, allowed = () => true) =>
    studio.runCheck('c1', root, tool, input as never, allowed)
  return { host, studio, owner, run }
}

const inputs = (host: { calls: string[] }) => host.calls.filter((call) => call.startsWith('interact'))

describe('Prüfaktionen aus 62 im Prüftab', () => {
  it('Text nur in ein einfaches Feld, nie in ein Kennwort; das Ergebnis nennt den Text nicht', async () => {
    const { host, run } = await checkTab()
    host.setPage(FIELDS)
    expect(await run('check_fill', { ref: '1:2', text: 'Ada' })).toEqual({ ok: true, result: { filled: true } })
    expect(await run('check_fill', { ref: '1:3', text: 'geheim' })).toEqual({ ok: true, result: { failed: 'failed' } })
    expect(await run('check_fill', { ref: '1:1', text: 'x' })).toEqual({ ok: true, result: { failed: 'failed' } })
    expect(inputs(host)).toEqual(['interact c1 type 2 3'])
  })

  it('Auswahl: genau eine Option mit dem Namen; mehrdeutig, fehlend oder kein Auswahlfeld ohne Eingabe', async () => {
    const { host, run } = await checkTab()
    host.setPage(FIELDS)
    expect(await run('check_select', { ref: '1:4', label: 'Österreich' })).toEqual({
      ok: true,
      result: { selected: true }
    })
    expect(await run('check_select', { ref: '1:4', label: 'Schweiz' })).toEqual({
      ok: true,
      result: { failed: 'failed' }
    })
    expect(await run('check_select', { ref: '1:4', label: 'Italien' })).toMatchObject({ result: { failed: 'failed' } })
    expect(await run('check_select', { ref: '1:2', label: 'Ada' })).toMatchObject({ result: { failed: 'failed' } })
    expect(inputs(host)).toEqual(['interact c1 select 4'])
  })

  it('Scrollen an der Mitte des sichtbaren Elements; ein Element außerhalb des Viewports ohne Eingabe', async () => {
    const { host, run } = await checkTab()
    host.setPage(FIELDS)
    expect(await run('check_scroll', { ref: '1:2', pixels: -300 })).toEqual({ ok: true, result: { scrolled: true } })
    expect(await run('check_scroll', { ref: '1:5', pixels: 300 })).toEqual({ ok: true, result: { failed: 'hidden' } })
    expect(inputs(host)).toEqual(['interact c1 scroll -300 @100,55'])
  })

  it('dev_resize ändert nur den Prüftab, die Höhe bleibt', async () => {
    const { host, studio, owner, run } = await checkTab()
    await studio.openTab(owner, { tabId: 'u1', source: dev })
    studio.place(owner, 'u1', { generation: 1, rect: { x: 400, y: 0, width: 800, height: 600 } })
    expect(await run('dev_resize', { width: 1280 })).toEqual({
      ok: true,
      result: { viewport: { width: 1280, height: 844 } }
    })
    expect(inputs(host)).toEqual(['interact c1 viewport 1280x844'])
    expect(host.placements('u1')).toEqual([{ generation: 1, rect: { x: 400, y: 0, width: 800, height: 600 } }])
  })

  it('alte Verweise nach einem neuen Dokument und Eingaben ohne Freigabe erreichen die Seite nicht', async () => {
    const { host, run } = await checkTab()
    host.setPage(FIELDS)
    expect(await run('check_open', { route: '/kunden/neu' })).toMatchObject({ ok: true })
    for (const [tool, input] of [
      ['check_fill', { ref: '1:2', text: 'Ada' }],
      ['check_select', { ref: '1:4', label: 'Österreich' }],
      ['check_scroll', { ref: '1:2', pixels: 100 }]
    ] as const)
      expect(await run(tool, input)).toEqual({ ok: true, result: { failed: 'stale-document' } })
    for (const [tool, input] of [
      ['check_fill', { ref: '2:2', text: 'Ada' }],
      ['check_select', { ref: '2:4', label: 'Österreich' }],
      ['check_scroll', { ref: '2:2', pixels: 100 }],
      ['dev_resize', { width: 800 }]
    ] as const)
      expect(await run(tool, input, () => false)).toEqual({ reason: 'approval-revoked' })
    expect(inputs(host)).toEqual([])
  })

  it('Nutzeransicht und fremde Seite werden nicht angesprochen', async () => {
    const { host, studio, owner, run } = await checkTab()
    host.setPage(FIELDS)
    await studio.openTab(owner, { tabId: 'u1', source: dev })
    const steps = [
      ['check_fill', { ref: '1:2', text: 'Ada' }],
      ['check_select', { ref: '1:4', label: 'Österreich' }],
      ['check_scroll', { ref: '1:2', pixels: 100 }],
      ['dev_resize', { width: 800 }]
    ] as const
    for (const [tool, input] of steps)
      expect(await studio.runCheck('u1', root, tool, input as never, () => true)).toEqual({ reason: 'no-check-tab' })
    host.follow('c1', { kind: 'url', origin: 'https://fremd.example', route: '/login' })
    for (const [tool, input] of steps) {
      const fresh = 'ref' in input ? { ...input, ref: input.ref.replace(/^1:/, '2:') } : input
      expect(await run(tool, fresh)).toEqual({ ok: true, result: { failed: 'blocked-origin' } })
    }
    expect(await run('check_click', { ref: '2:1' })).toEqual({ ok: true, result: { failed: 'blocked-origin' } })
    expect(inputs(host)).toEqual([])
    // Der Weg zurück bleibt: Eine Route lädt immer die registrierte Herkunft.
    expect(await run('check_open', { route: '/kunden' })).toEqual({ ok: true, result: { route: '/kunden' } })
    expect(host.calls.at(-1)).toBe('navigate c1 load')
    expect(host.calls.some((call) => call.startsWith('press'))).toBe(false)
  })

  it('verzögerter Port: neues Dokument vor der Eingabe oder vor der Rückgabe eines Ausschnitts', async () => {
    const { host, run } = await checkTab()
    host.setPage(FIELDS)
    let release = host.hold()
    const typing = run('check_fill', { ref: '1:2', text: 'Ada' })
    host.follow('c1', { kind: 'url', origin: 'http://localhost:5173', route: '/kunden/2' })
    release()
    expect(await typing).toEqual({ ok: true, result: { failed: 'stale-document' } })
    release = host.hold()
    const reading = run('check_snapshot')
    await Promise.resolve()
    host.follow('c1', { kind: 'url', origin: 'http://localhost:5173', route: '/kunden/3' })
    release()
    expect(await reading).toEqual({ ok: true, result: { failed: 'stale-document' } })
    expect(inputs(host)).toEqual([])
  })

  it('die Aufnahme enthält nur den Prüftab', async () => {
    const { host, studio, owner, run } = await checkTab()
    await studio.openTab(owner, { tabId: 'u1', source: dev })
    const capture = vi.spyOn(host, 'capture')
    expect(await run('check_capture')).toMatchObject({ ok: true, evidence: { finding: { kind: 'capture' } } })
    expect(capture.mock.calls.map(([document]) => document.tabId)).toEqual(['c1'])
    expect(capture.mock.calls[0]?.[1]).toEqual({ x: 0, y: 0, width: 390, height: 844 })
  })
})

describe('Prüftab im Browser-Studio (design-studio/20)', () => {
  it('eigene Partition, zählt zu den 8 Tabs des Fensters, nur er ist ein Prüftab', async () => {
    const { host, studio, owner } = await checkTab()
    expect(host.calls).toContain('open c1 isolated c1')
    for (let n = 0; n < 7; n++) await studio.openTab(owner, { tabId: `t${n}`, source: dev })
    expect(await studio.openTab(owner, { tabId: 't7', source: dev })).toEqual({ reason: 'limit' })
    expect(studio.checkTab('c1')?.owner.pageId).toBe(1)
    expect(studio.checkTab('t0')).toBeUndefined()
  })

  it('Ausschnitt: Route, Viewport und Elemente mit kurzlebiger Referenz, ohne Werte', async () => {
    const { run } = await checkTab()
    expect(await run('check_snapshot')).toEqual({
      ok: true,
      result: {
        route: '/kunden',
        viewport: { width: 390, height: 844 },
        elements: [
          { ref: '1:1', role: 'button', name: 'Kunde anlegen' },
          { ref: '1:2', role: 'searchbox', name: 'Suche' }
        ]
      }
    })
  })

  it('Erwartungen mit App-geprüftem Beleg: Herkunft, Zeit, Viewport', async () => {
    const { run } = await checkTab()
    const visible = await run('check_expect', { kind: 'visible', role: 'button', name: 'Kunde anlegen' })
    expect(visible).toMatchObject({
      ok: true,
      result: { passed: true },
      evidence: {
        finding: { kind: 'visible', role: 'button', name: 'Kunde anlegen' },
        passed: true,
        origin: 'http://localhost:5173',
        viewport: { width: 390, height: 844 }
      }
    })
    expect('evidence' in visible && visible.evidence?.at).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    expect(await run('check_expect', { kind: 'visible', name: 'Gibt es nicht' })).toMatchObject({
      result: { passed: false },
      evidence: { passed: false }
    })
    expect(await run('check_expect', { kind: 'route', route: '/kunden' })).toMatchObject({
      evidence: { finding: { kind: 'route', route: '/kunden' }, passed: true }
    })
  })

  it('Aufnahme des sichtbaren Prüftabs als Beleg', async () => {
    const { run } = await checkTab()
    expect(await run('check_capture')).toMatchObject({
      ok: true,
      evidence: { finding: { kind: 'capture' }, viewport: { width: 390, height: 844 } }
    })
  })

  it('Klick und Route nur, wenn die Freigabe direkt vor der Eingabe noch gilt', async () => {
    const { host, run } = await checkTab()
    expect(await run('check_click', { ref: '1:1' }, () => false)).toEqual({ reason: 'approval-revoked' })
    expect(host.calls.some((call) => call.startsWith('press'))).toBe(false)
    expect(await run('check_click', { ref: '1:1' })).toEqual({ ok: true, result: { clicked: true } })
    expect(host.calls).toContain('press c1 1')
    expect(await run('check_open', { route: '/kunden/neu' })).toEqual({ ok: true, result: { route: '/kunden/neu' } })
    expect(await run('check_click', { ref: '1:1' })).toEqual({ ok: true, result: { failed: 'stale-document' } })
  })

  it('ohne Prüftab oder nach Absturz: no-check-tab', async () => {
    const { host, studio } = await checkTab()
    expect(await studio.runCheck('t9', root, 'check_snapshot', {} as never, () => true)).toEqual({
      reason: 'no-check-tab'
    })
    host.crash('c1')
    expect(await studio.runCheck('c1', root, 'check_snapshot', {} as never, () => true)).toEqual({
      reason: 'no-check-tab'
    })
  })
})
