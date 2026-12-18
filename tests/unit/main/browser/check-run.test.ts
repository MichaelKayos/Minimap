/**
 * Die Schritte im Prüftab (design-studio/20) am Browser-Studio mit dem Fake-Host:
 * eigene Partition, zählt zu den 8 Tabs, Ausschnitt, Erwartung, Aufnahme mit
 * Beleg, Route und Klick erst nach der Prüfung direkt vor der Eingabe.
 */
import { describe, expect, it, vi } from 'vitest'
import { createBrowserStudio, createSourceResolver } from '@src/main/browser'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { AppData } from '@src/main/ports/app-data'
import type { AbsolutePath } from '@src/shared/brands'
import { fakeBrowserHost } from '@tests/fakes/browser-host'
import { fakeCaptureStore } from '@tests/fakes/capture-store'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { fakePage } from '@tests/fakes/connection'

const root = 'C:/Projekte/kunden' as AbsolutePath
const dev = { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' } as const
const noAppData = {
  read: () => undefined,
  readChecked: () => undefined,
  setKey() {},
  update() {}
} as unknown as AppData

async function checkTab() {
  const host = fakeBrowserHost()
  const studio = createBrowserStudio({
    host,
    captureStore: fakeCaptureStore(),
    appData: noAppData,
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
