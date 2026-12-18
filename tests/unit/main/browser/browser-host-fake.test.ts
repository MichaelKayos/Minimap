import { describe, expect, it } from 'vitest'
import { fakeBrowserHost } from '../../../fakes/browser-host'
import type { BrowserHostEvent } from '@src/shared/browser'

const owner = { pageId: 1 }
const dev = { kind: 'url', origin: 'http://localhost:5173', route: '/' } as const

describe('Ersatz für den Browser-Host: Gründe und Generationen wie im Adaptervertrag', () => {
  it('erhöht die Dokumentgeneration bei Laden, Neuladen, Zurück und nach einem Absturz', async () => {
    const host = fakeBrowserHost()
    expect(await host.open(owner, { tabId: 't1', slot: 0, address: dev })).toEqual({ tabId: 't1', documentEpoch: 1 })
    expect(await host.navigate('t1', { kind: 'load', address: { ...dev, route: '/b' } })).toEqual({
      tabId: 't1',
      documentEpoch: 2
    })
    expect(await host.navigate('t1', { kind: 'back' })).toMatchObject({ documentEpoch: 3 })
    expect(await host.navigate('t1', { kind: 'back' })).toEqual({ reason: 'failed' })
    host.crash('t1')
    expect(await host.navigate('t1', { kind: 'reload' })).toMatchObject({ documentEpoch: 4 })
  })

  it('weist eine Referenz einer älteren Generation mit stale-document ab', async () => {
    const host = fakeBrowserHost()
    const first = await host.open(owner, { tabId: 't1', slot: 0, address: dev })
    await host.navigate('t1', { kind: 'reload' })
    if ('reason' in first) throw new Error('offen')
    expect(await host.hitTest(first, { x: 1, y: 1 })).toEqual({ reason: 'stale-document' })
    expect(await host.describe({ ...first, backendNodeId: 1 })).toEqual({ reason: 'stale-document' })
  })

  it('ergibt limit beim neunten Tab eines Fensters, nicht in einem anderen Fenster', async () => {
    const host = fakeBrowserHost()
    for (let slot = 0; slot < 8; slot++) await host.open(owner, { tabId: `t${slot}`, slot, address: dev })
    expect(await host.open(owner, { tabId: 't8', slot: 8, address: dev })).toEqual({ reason: 'limit' })
    expect(await host.open({ pageId: 2 }, { tabId: 'u0', slot: 0, address: dev })).not.toHaveProperty('reason')
  })

  it('antwortet nach einem Absturz mit crashed oder, wenn so eingestellt, nie', async () => {
    const host = fakeBrowserHost()
    const document = await host.open(owner, { tabId: 't1', slot: 0, address: dev })
    host.place('t1', { generation: 1, rect: { x: 0, y: 0, width: 10, height: 10 } })
    host.crash('t1')
    expect(await host.freeze('t1')).toEqual({ reason: 'crashed' })
    if ('reason' in document) throw new Error('offen')
    expect(await host.capture(document, { x: 0, y: 0, width: 1, height: 1 })).toEqual({ reason: 'crashed' })

    const hanging = fakeBrowserHost({ hangsAfterCrash: true })
    await hanging.open(owner, { tabId: 't1', slot: 0, address: dev })
    hanging.crash('t1')
    const answer = await Promise.race([
      hanging.freeze('t1'),
      new Promise((done) => setTimeout(() => done('hängt'), 10))
    ])
    expect(answer).toBe('hängt')
  })

  it('friert ein, verbirgt nur mit der passenden Aufnahme und taut auf; verborgen ergibt hidden', async () => {
    const host = fakeBrowserHost()
    await host.open(owner, { tabId: 't1', slot: 0, address: dev })
    expect(await host.freeze('t1')).toEqual({ reason: 'hidden' })
    host.place('t1', { generation: 2, rect: { x: 0, y: 40, width: 600, height: 400 } })
    host.place('t1', { generation: 1, shown: false })
    expect(host.placements('t1')).toHaveLength(1)
    const frozen = await host.freeze('t1')
    expect(frozen).toMatchObject({ frozenId: 'f1', size: { width: 600, height: 400 } })
    expect(await host.freeze('t1')).toEqual({ reason: 'busy' })
    host.hide('t1', 'f1')
    host.thaw('t1')
    expect(host.calls.slice(-4)).toEqual(['freeze t1', 'freeze t1', 'hide t1 f1', 'thaw t1'])
  })

  it('meldet Ereignisse und schließt alle Tabs eines Fensters', async () => {
    const host = fakeBrowserHost()
    const events: BrowserHostEvent[] = []
    host.on((event) => events.push(event))
    host.reject((address) => address.kind === 'url' && address.origin.includes('example'), 'blocked-origin')
    expect(
      await host.open(owner, {
        tabId: 'x',
        slot: 0,
        address: { kind: 'url', origin: 'https://example.com', route: '/' }
      })
    ).toEqual({ reason: 'blocked-origin' })
    await host.open(owner, { tabId: 't1', slot: 0, address: dev })
    host.escape('t1')
    await host.closeScope(owner)
    expect(events.map((event) => event.kind)).toEqual(['loading', 'document', 'loading', 'escape', 'closed'])
    expect(host.tabs()).toEqual([])
  })
})
