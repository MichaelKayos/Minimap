import { describe, expect, it } from 'vitest'
import {
  MAX_BROWSER_TABS,
  addressOf,
  applyHostEvent,
  emptyGuest,
  originKindOf,
  readStoredBrowserTabs,
  sourceFromAddress,
  type StoredTab
} from '@src/shared/browser'

describe('Adressfeld des Studios', () => {
  it('liest http und https als Herkunft und Route', () => {
    expect(sourceFromAddress(' http://localhost:5173/kunden?x=1#a ')).toEqual({
      kind: 'url',
      origin: 'http://localhost:5173',
      route: '/kunden?x=1#a'
    })
    expect(sourceFromAddress('https://example.com')).toEqual({ kind: 'url', origin: 'https://example.com', route: '/' })
  })

  it('liest einen Pfad auf .html relativ zur Umgebung als Datei', () => {
    expect(sourceFromAddress('docs\\clickdummy.html')).toEqual({ kind: 'file', path: 'docs/clickdummy.html' })
  })

  it('weist andere Schemas, Zugangsdaten, absolute Pfade und .. ab', () => {
    for (const text of [
      '',
      'javascript:alert(1)',
      'file:///C:/x.html',
      'https://user:pw@localhost/',
      '/etc/x.html',
      'C:/x.html',
      '../x.html',
      'nur Text'
    ])
      expect(sourceFromAddress(text)).toBe('invalid-address')
  })

  it('zeigt die Adresse und nennt die Herkunft als Wort', () => {
    const local = { kind: 'url', origin: 'http://127.0.0.1:3000', route: '/a' } as const
    expect(addressOf(local)).toBe('http://127.0.0.1:3000/a')
    expect(originKindOf(local)).toBe('local-server')
    expect(originKindOf({ kind: 'url', origin: 'https://example.com', route: '/' })).toBe('external')
    expect(originKindOf({ kind: 'file', path: 'a.html' })).toBe('file')
  })
})

describe('Stand eines Gastes', () => {
  const noHistory = { canGoBack: false, canGoForward: false }

  it('übernimmt ein neues Dokument und verwirft ältere Generationen', () => {
    const state = applyHostEvent(emptyGuest('t1'), {
      kind: 'document',
      document: { tabId: 't1', documentEpoch: 2 },
      url: 'http://localhost/',
      title: 'Kunden',
      canGoBack: true,
      canGoForward: false
    })
    expect(state).toMatchObject({ documentEpoch: 2, title: 'Kunden', canGoBack: true, canGoForward: false })
    expect(
      applyHostEvent(state!, {
        ...noHistory,
        kind: 'document',
        document: { tabId: 't1', documentEpoch: 1 },
        url: '',
        title: ''
      })
    ).toBeUndefined()
  })

  it('bleibt nach einem Absturz beendet, bis ein neues Dokument kommt', () => {
    const crashed = applyHostEvent({ ...emptyGuest('t1'), loading: true }, { kind: 'crashed', tabId: 't1' })!
    expect(crashed).toMatchObject({ crashed: true, loading: false })
    expect(applyHostEvent(crashed, { kind: 'debugger-detached', tabId: 't1' })).toBeUndefined()
    const reloaded = applyHostEvent(crashed, {
      kind: 'document',
      document: { tabId: 't1', documentEpoch: 1 },
      url: 'x',
      title: '',
      ...noHistory
    })
    expect(reloaded?.crashed).toBe(false)
  })
})

describe('Tabs nach einem Neustart (Q18)', () => {
  const tab: StoredTab = {
    source: { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' },
    prototypeId: 'pr-01',
    viewport: { preset: 'mobile' }
  }

  it('liest gültige Tabs, den aktiven und den Entwurf', () => {
    expect(readStoredBrowserTabs({ tabs: [tab, tab], active: 1, draft: { tab: 1, text: 'Knopf' } })).toEqual({
      tabs: [tab, tab],
      active: 1,
      draft: { tab, text: 'Knopf' }
    })
  })

  it('lässt ungültige Tabs fallen, schneidet bei acht ab und verwirft einen Entwurf ohne Tab', () => {
    const stored = readStoredBrowserTabs({
      tabs: [{ source: { kind: 'file', path: '../x.html' }, viewport: { preset: 'desktop' } }, ...Array(10).fill(tab)],
      active: 9,
      draft: { tab: 7, text: 'x'.repeat(2001) }
    })
    expect(stored.tabs).toHaveLength(MAX_BROWSER_TABS)
    expect(stored.active).toBe(0)
    expect(stored.draft).toBeNull()
  })

  it('behält die Felder einer Rückmeldung im Entwurf; kaputte Felder fallen weg, der Text bleibt (design-studio/15)', () => {
    const note = {
      id: 'an-01m9j631vryj1tbam6',
      prototype: 'pr-01m9fh5nt0garhjtdh',
      route: '/kunden',
      viewport: { width: 1440, height: 900 },
      area: { x: 0, y: 10, width: 100, height: 50, scrollY: 0 },
      captureId: 'cp-01m9k00000000000aa'
    }
    expect(readStoredBrowserTabs({ tabs: [tab], active: 0, draft: { tab: 0, text: 'T', note } }).draft).toEqual({
      tab,
      text: 'T',
      note
    })
    const broken = { ...note, id: '../x' }
    expect(readStoredBrowserTabs({ tabs: [tab], active: 0, draft: { tab: 0, text: 'T', note: broken } }).draft).toEqual(
      {
        tab,
        text: 'T'
      }
    )
  })

  it('gilt bei fremden Daten als leer', () => {
    expect(readStoredBrowserTabs('kaputt')).toEqual({ tabs: [], active: 0, draft: null })
  })
})
