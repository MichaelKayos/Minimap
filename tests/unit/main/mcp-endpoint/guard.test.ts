/**
 * Die Prüfung jeder Anfrage an den MCP-Endpunkt (mcp-server/03, Q16): erst `Host` (DNS-Rebinding), dann `Origin`
 * (Browser), dann das Token, zuletzt der Pfad. Die Reihenfolge hält Fremde vom Rest fern: Wer kein Token hat,
 * erfährt nicht, welche Pfade es gibt.
 */
import { describe, expect, it } from 'vitest'
import { admitRequest, tokenMatches } from '@src/main/mcp-endpoint/guard'
import type { McpHttpRequest } from '@src/main/ports/mcp-endpoint'
import { emptyToolServer } from '../../../fakes/mcp-endpoint'

const TOKEN = 'mm_' + 'a'.repeat(43)
const PORT = 47615
const inbox = emptyToolServer('minimap-inbox')

function request(overrides: Partial<McpHttpRequest> = {}): McpHttpRequest {
  return {
    method: 'POST',
    path: '/mcp/inbox',
    host: `127.0.0.1:${PORT}`,
    origin: undefined,
    authorization: `Bearer ${TOKEN}`,
    ...overrides
  }
}

const admit = (overrides: Partial<McpHttpRequest> = {}) =>
  admitRequest(request(overrides), {
    port: PORT,
    token: TOKEN,
    server: (name) => (name === 'inbox' ? inbox : undefined)
  })

describe('Prüfung einer Anfrage', () => {
  it('lässt eine Anfrage mit gültigem Host, ohne Origin, mit Token auf einen eingehängten Server durch', () => {
    expect(admit()).toEqual({ server: 'inbox', handler: inbox })
    expect(admit({ host: `localhost:${PORT}` })).toEqual({ server: 'inbox', handler: inbox })
  })

  it('weist einen fremden Host ab (DNS-Rebinding), auch mit gültigem Token', () => {
    expect(admit({ host: `rebind.example:${PORT}` })).toEqual({ reason: 'forbidden-host' })
    expect(admit({ host: undefined })).toEqual({ reason: 'forbidden-host' })
  })

  it('weist jede Anfrage mit Origin ab, auch ein Preflight und auch von localhost', () => {
    expect(admit({ origin: 'https://evil.example' })).toEqual({ reason: 'forbidden-origin' })
    expect(admit({ method: 'OPTIONS', origin: 'https://evil.example', authorization: undefined })).toEqual({
      reason: 'forbidden-origin'
    })
    expect(admit({ origin: `http://localhost:${PORT}` })).toEqual({ reason: 'forbidden-origin' })
  })

  it('weist fehlenden, falschen und abgeschnittenen Token ab', () => {
    expect(admit({ authorization: undefined })).toEqual({ reason: 'unauthorized' })
    expect(admit({ authorization: `Bearer mm_${'b'.repeat(43)}` })).toEqual({ reason: 'unauthorized' })
    expect(admit({ authorization: `Bearer ${TOKEN.slice(0, -1)}` })).toEqual({ reason: 'unauthorized' })
    expect(admit({ authorization: TOKEN })).toEqual({ reason: 'unauthorized' })
    expect(admit({ authorization: 'Bearer ' })).toEqual({ reason: 'unauthorized' })
  })

  it.each([`127.0.0.1:${PORT}`, `[::1]:${PORT}`, `localhost:${PORT}`])(
    'prüft über %s Origin, Token und Pfad gleich',
    (host) => {
      expect(admit({ host })).toEqual({ server: 'inbox', handler: inbox })
      expect(admit({ host, origin: `http://${host}` })).toEqual({ reason: 'forbidden-origin' })
      expect(admit({ host, authorization: undefined })).toEqual({ reason: 'unauthorized' })
      expect(admit({ host, path: '/mcp/studio' })).toEqual({ reason: 'unknown-server' })
      expect(admit({ host, path: '/mcp/extensions' })).toEqual({ reason: 'server-disabled' })
    }
  )

  it('verlangt das Token vor dem Pfad: Ohne Token bleibt ein unbekannter Pfad 401', () => {
    expect(admit({ path: '/geheim', authorization: undefined })).toEqual({ reason: 'unauthorized' })
  })

  it('meldet einen unbekannten Pfad als unknown-server', () => {
    expect(admit({ path: '/' })).toEqual({ reason: 'unknown-server' })
    expect(admit({ path: '/mcp/studio' })).toEqual({ reason: 'unknown-server' })
  })

  it('meldet einen reservierten Pfad ohne Server als server-disabled', () => {
    expect(admit({ path: '/mcp/extensions' })).toEqual({ reason: 'server-disabled' })
  })

  it('weist ohne Token des Rechners alles ab', () => {
    const none = admitRequest(request(), { port: PORT, token: undefined, server: () => inbox })
    expect(none).toEqual({ reason: 'unauthorized' })
  })
})

describe('Vergleich des Tokens', () => {
  it('nimmt das Schema „Bearer“ ohne Rücksicht auf Groß- und Kleinschreibung', () => {
    expect(tokenMatches(`bearer ${TOKEN}`, TOKEN)).toBe(true)
    expect(tokenMatches(`Basic ${TOKEN}`, TOKEN)).toBe(false)
  })

  it('vergleicht auch sehr lange Werte ohne Fehler', () => {
    expect(tokenMatches(`Bearer ${'x'.repeat(10_000)}`, TOKEN)).toBe(false)
  })
})
