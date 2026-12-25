/** Die reinen Prüfungen des MCP-Endpunkts (mcp-server/03): `Host` gegen DNS-Rebinding, Pfade, Grenzen des Ports. */
import { describe, expect, it } from 'vitest'
import { hostAllowed, isEndpointPort, serverOfPath } from '@src/shared/mcp/endpoint'

describe('Host des Endpunkts', () => {
  it('lässt 127.0.0.1, [::1] und localhost mit dem eigenen Port zu', () => {
    expect(hostAllowed('127.0.0.1:47615', 47615)).toBe(true)
    expect(hostAllowed('[::1]:47615', 47615)).toBe(true)
    expect(hostAllowed('localhost:47615', 47615)).toBe(true)
    expect(hostAllowed('LOCALHOST:47615', 47615)).toBe(true)
  })

  it('weist einen fremden Namen ab, auch wenn er auf 127.0.0.1 zeigt (DNS-Rebinding)', () => {
    expect(hostAllowed('evil.example:47615', 47615)).toBe(false)
    expect(hostAllowed('127.0.0.1.nip.io:47615', 47615)).toBe(false)
  })

  it('weist einen anderen Port, fehlenden Port und fehlenden Host ab', () => {
    expect(hostAllowed('127.0.0.1:8080', 47615)).toBe(false)
    expect(hostAllowed('127.0.0.1', 47615)).toBe(false)
    expect(hostAllowed('[::1]:8080', 47615)).toBe(false)
    expect(hostAllowed('[::1]', 47615)).toBe(false)
    expect(hostAllowed('::1:47615', 47615)).toBe(false)
    expect(hostAllowed('[::]:47615', 47615)).toBe(false)
    expect(hostAllowed(undefined, 47615)).toBe(false)
  })
})

describe('Pfade des Endpunkts', () => {
  it('kennt je Server genau einen Pfad, auch mit Abfrage', () => {
    expect(serverOfPath('/mcp/extensions')).toBe('extensions')
    expect(serverOfPath('/mcp/inbox?x=1')).toBe('inbox')
    expect(serverOfPath('/mcp/minimap')).toBe('minimap')
  })

  it('kennt keinen anderen Pfad', () => {
    expect(serverOfPath('/')).toBeUndefined()
    expect(serverOfPath('/mcp')).toBeUndefined()
    expect(serverOfPath('/mcp/studio')).toBeUndefined()
    expect(serverOfPath('/mcp/inbox/')).toBeUndefined()
  })
})

describe('Port des Endpunkts', () => {
  it('gilt zwischen 1024 und 65535 als ganze Zahl', () => {
    expect(isEndpointPort(1024)).toBe(true)
    expect(isEndpointPort(65535)).toBe(true)
    expect(isEndpointPort(1023)).toBe(false)
    expect(isEndpointPort(65536)).toBe(false)
    expect(isEndpointPort(47615.5)).toBe(false)
  })
})
