// Ticket 35: Der Host vermittelt genau die freigegebene Anfrage. Fremde Ziele, lokale Adressen (auch nach dem
// Auflösen), unerlaubte Weiterleitungen, implizite Zugangsdaten, Größe, Zeit und Format sind begrenzt.
import { describe, expect, it, vi } from 'vitest'
import { NETWORK_LIMITS, relayRequest } from '@src/main/interaction-frame/network-relay'
import type { NetworkRequest } from '@src/shared/interactions/network-access'
import { fakeNetworkTransport } from '../../../fakes/network-transport'

const stand: NetworkRequest = {
  id: 'stand',
  purpose: 'Build-Stand zeigen',
  method: 'GET',
  url: 'https://api.example.com/stand',
  headers: { accept: 'application/json' }
}

describe('Netzaufruf über den Host', () => {
  it('ruft genau die Anfrage ab, an die geprüfte Adresse, nur mit den genannten Kopfzeilen', async () => {
    const net = fakeNetworkTransport()
    net.json('GET https://api.example.com/stand', { gruen: true })
    expect(await relayRequest(net.transport, stand)).toEqual({
      ok: true,
      status: 200,
      format: 'json',
      body: '{"gruen":true}',
      stale: false
    })
    expect(net.sent).toEqual([
      {
        method: 'GET',
        url: 'https://api.example.com/stand',
        address: '93.184.216.34',
        headers: { accept: 'application/json' },
        maxBytes: NETWORK_LIMITS.bytes,
        timeoutMs: NETWORK_LIMITS.timeoutMs
      }
    ])
    // Keine impliziten Cookies oder Zugangsdaten: Es gibt sie im Vertrag des Transports nicht.
    expect(Object.keys(net.sent[0]?.headers ?? {})).not.toContain('cookie')
  })

  it('sendet den Körper einer ändernden Anfrage unverändert', async () => {
    const net = fakeNetworkTransport()
    const post = { ...stand, id: 'melden', method: 'POST' as const, body: '{"a":1}' }
    net.routes.set('POST https://api.example.com/stand', { status: 201, contentType: 'text/plain', body: 'ok' })
    expect(await relayRequest(net.transport, post)).toMatchObject({ ok: true, status: 201, format: 'text', body: 'ok' })
    expect(net.sent[0]?.body).toBe('{"a":1}')
  })

  it('sperrt einen öffentlichen Namen, der auf eine lokale Adresse zeigt', async () => {
    const net = fakeNetworkTransport()
    net.names.set('api.example.com', ['93.184.216.34', '127.0.0.1'])
    expect(await relayRequest(net.transport, stand)).toEqual({ ok: false, reason: 'blocked-target' })
    net.names.set('api.example.com', ['::ffff:10.0.0.1'])
    expect(await relayRequest(net.transport, stand)).toEqual({ ok: false, reason: 'blocked-target' })
    expect(net.sent).toEqual([])
  })

  it('sperrt lokale Ziele schon vor dem Auflösen', async () => {
    const net = fakeNetworkTransport()
    for (const url of ['https://localhost/a', 'https://192.168.0.1/a', 'https://[::1]/a', 'http://api.example.com/']) {
      expect(await relayRequest(net.transport, { ...stand, url }), url).toEqual({ ok: false, reason: 'blocked-target' })
    }
    expect(net.sent).toEqual([])
  })

  it('folgt einer Weiterleitung nur bei GET auf dieselbe Herkunft und prüft sie wie das Ziel', async () => {
    const net = fakeNetworkTransport()
    net.routes.set('GET https://api.example.com/stand', { status: 302, location: '/stand/neu' })
    net.json('GET https://api.example.com/stand/neu', [1])
    expect(await relayRequest(net.transport, stand)).toMatchObject({ ok: true, body: '[1]' })
    expect(net.sent.map((request) => request.url)).toEqual([
      'https://api.example.com/stand',
      'https://api.example.com/stand/neu'
    ])
  })

  it('blockiert Weiterleitungen auf eine fremde Herkunft, auf lokale Adressen, bei POST und ohne Ende', async () => {
    const net = fakeNetworkTransport()
    net.routes.set('GET https://api.example.com/stand', { status: 301, location: 'https://evil.example/stand' })
    expect(await relayRequest(net.transport, stand)).toEqual({ ok: false, reason: 'blocked-redirect' })
    net.routes.set('GET https://api.example.com/stand', { status: 307, location: 'https://127.0.0.1/' })
    expect(await relayRequest(net.transport, stand)).toEqual({ ok: false, reason: 'blocked-redirect' })
    net.routes.set('POST https://api.example.com/stand', { status: 307, location: '/anders' })
    expect(await relayRequest(net.transport, { ...stand, method: 'POST' })).toEqual({
      ok: false,
      reason: 'blocked-redirect'
    })
    net.routes.set('GET https://api.example.com/stand', { status: 302, location: '/stand' })
    expect(await relayRequest(net.transport, stand)).toEqual({ ok: false, reason: 'blocked-redirect' })
    expect(net.sent.filter((request) => request.method === 'GET')).toHaveLength(2 + 1 + NETWORK_LIMITS.redirects)
  })

  it('begrenzt Antwortformat und Größe', async () => {
    const net = fakeNetworkTransport()
    const key = 'GET https://api.example.com/stand'
    net.routes.set(key, { status: 200, contentType: 'image/png', body: 'x' })
    expect(await relayRequest(net.transport, stand)).toEqual({ ok: false, reason: 'unsupported-format' })
    net.routes.set(key, { status: 200, contentType: 'application/json', body: '{kaputt' })
    expect(await relayRequest(net.transport, stand)).toEqual({ ok: false, reason: 'unsupported-format' })
    net.routes.set(key, { status: 200, contentType: 'text/plain', body: new Uint8Array([0xff, 0xfe]) })
    expect(await relayRequest(net.transport, stand)).toEqual({ ok: false, reason: 'unsupported-format' })
    net.routes.set(key, { status: 200, contentType: 'text/plain', body: new Uint8Array(NETWORK_LIMITS.bytes + 1) })
    expect(await relayRequest(net.transport, stand)).toEqual({ ok: false, reason: 'too-large' })
    net.routes.set(key, { reason: 'timeout' })
    expect(await relayRequest(net.transport, stand)).toEqual({ ok: false, reason: 'timeout' })
  })

  it('meldet offline, wenn weder Name noch Verbindung gehen', async () => {
    const net = fakeNetworkTransport()
    net.state.offline = true
    expect(await relayRequest(net.transport, stand)).toEqual({ ok: false, reason: 'offline' })
  })

  it('wartet höchstens die Gesamtzeit, auch wenn der Transport nie antwortet', async () => {
    vi.useFakeTimers()
    try {
      const net = fakeNetworkTransport()
      net.transport.lookup = () => new Promise(() => undefined)
      const pending = relayRequest(net.transport, stand)
      await vi.advanceTimersByTimeAsync(NETWORK_LIMITS.totalMs)
      expect(await pending).toEqual({ ok: false, reason: 'timeout' })
    } finally {
      vi.useRealTimers()
    }
  })
})
