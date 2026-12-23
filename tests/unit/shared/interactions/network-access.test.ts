// Ticket 35: Eine Custom-Seite nennt jeden Netzaufruf vollständig im Inhalt. Cookies, Zugangsdaten, lokale Ziele
// und ein GET mit Körper gibt es nicht; die Bindung einer Freigabe umfasst die ganze Anfrage.
import { describe, expect, it } from 'vitest'
import { readCustomPage } from '@src/shared/interactions/custom-page'
import type { Content } from '@src/shared/interactions/interaction'
import { networkBinding, networkChoicesFor, type NetworkRequest } from '@src/shared/interactions/network-access'

const stand = { id: 'stand', purpose: 'Stand zeigen', method: 'GET', url: 'https://api.example.com/stand' }

const pageWith = (network: unknown): Content =>
  ({
    type: 'custom',
    package: 'fragen',
    question: {
      id: 'wahl',
      options: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' }
      ]
    },
    network
  }) as Content

const accepted = (network: unknown) => !('reason' in readCustomPage(pageWith(network)))

describe('Netzaufrufe im Inhalt einer Custom-Seite', () => {
  it('nimmt vollständige Anfragen an', () => {
    expect(accepted([stand])).toBe(true)
    const post = { ...stand, id: 'melden', method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }
    expect(accepted([stand, post])).toBe(true)
  })

  it('lehnt Cookies, Anmeldung und andere Kopfzeilen ab', () => {
    for (const name of ['cookie', 'authorization', 'proxy-authorization', 'x-api-key', 'Cookie'])
      expect(accepted([{ ...stand, headers: { [name]: 'geheim' } }]), name).toBe(false)
    expect(accepted([{ ...stand, headers: { accept: 'a\r\ncookie: b' } }])).toBe(false)
  })

  it('lehnt lokale, unverschlüsselte und angemeldete Ziele ab', () => {
    for (const url of [
      'https://localhost/x',
      'https://10.0.0.1/',
      'http://api.example.com/',
      'https://a:b@api.example.com/'
    ])
      expect(accepted([{ ...stand, url }]), url).toBe(false)
  })

  it('lehnt ein GET mit Körper, doppelte IDs, unbekannte Felder und zu viele Anfragen ab', () => {
    expect(accepted([{ ...stand, body: 'x' }])).toBe(false)
    expect(accepted([stand, stand])).toBe(false)
    expect(accepted([{ ...stand, credentials: 'include' }])).toBe(false)
    expect(accepted(Array.from({ length: 9 }, (_, index) => ({ ...stand, id: `r${index}` })))).toBe(false)
    expect(accepted([])).toBe(false)
  })

  it('bindet eine Freigabe an Fassung, Session, Methode, Ziel, Kopfzeilen und Körper, nicht an den Zweck', () => {
    const request = stand as NetworkRequest
    const owner = { version: 1, sessionId: 's1' }
    const same = networkBinding(owner, request)
    expect(networkBinding(owner, { ...request, purpose: 'Anders beschrieben' })).toEqual(same)
    for (const changed of [
      { ...request, url: 'https://api.example.com/anders' },
      { ...request, method: 'DELETE' as const },
      { ...request, headers: { accept: 'text/plain' } }
    ])
      expect(networkBinding(owner, changed)).not.toEqual(same)
    expect(networkBinding({ ...owner, version: 2 }, request)).not.toEqual(same)
  })

  it('eine ändernde Anfrage gibt es nicht bis Widerruf', () => {
    expect(networkChoicesFor('GET')).toEqual(['deny', 'once', 'interaction'])
    expect(networkChoicesFor('POST')).toEqual(['deny', 'once'])
  })
})
