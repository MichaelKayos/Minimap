/**
 * Der MCP-Endpunkt im Kern (mcp-server/03, Q3, Q9, Q10, Q20): Zustand je Übergang gegen den Ersatz des Ports, Token
 * des Rechners, „Mit der App starten“ und der eine Hinweis beim Start, die Variablen für Terminals und Sessions.
 */
import { describe, expect, it, vi } from 'vitest'
import { createMcpEndpoint, type McpEndpointParts } from '@src/main/mcp-endpoint'
import type { McpEndpointState } from '@src/shared/mcp/endpoint'
import { emptyToolServer, fakeMcpHttpHost, memoryTokenFile } from '../../../fakes/mcp-endpoint'

const VALID = 'mm_' + 'Q'.repeat(43)

function setup(overrides: Partial<McpEndpointParts> = {}) {
  const http = fakeMcpHttpHost()
  const tokenFile = memoryTokenFile()
  const settings = { port: 47615, autoStart: false }
  const lines: [string, unknown][] = []
  const log = {
    info: (operation: string, details: unknown) => void lines.push([operation, details]),
    error: (operation: string, error: unknown) => void lines.push([operation, error])
  }
  const endpoint = createMcpEndpoint({
    http,
    tokenFile,
    log,
    port: () => settings.port,
    autoStart: () => settings.autoStart,
    ...overrides
  })
  const seen: McpEndpointState[] = []
  endpoint.onChange((state) => seen.push(state))
  return { endpoint, http, tokenFile, settings, seen, lines }
}

const authorized = (token: string) => ({
  method: 'POST',
  path: '/mcp/inbox',
  host: '127.0.0.1:47615',
  origin: undefined,
  authorization: `Bearer ${token}`
})

describe('Fehler im HTTP-Host', () => {
  it('gehen ins Protokoll, nicht verloren', async () => {
    const { endpoint, http, lines } = setup()
    await endpoint.start()
    const error = new Error('kaputt')
    http.handlers()!.failed?.(error)
    expect(lines).toContainEqual(['MCP-Endpunkt: Anfrage gescheitert', error])
  })
})

describe('Zustand des Endpunkts', () => {
  it('ist ab Werk aus und bindet nichts', async () => {
    const { endpoint, http } = setup()
    await endpoint.prepare()
    expect(endpoint.state()).toEqual({ state: 'off' })
    expect(http.listens).toEqual([])
  })

  it('aus → startet → läuft auf dem Port aus den Einstellungen', async () => {
    const { endpoint, http, settings, seen } = setup()
    settings.port = 50123
    expect(await endpoint.start()).toEqual({ state: 'running', port: 50123 })
    expect(seen).toEqual([
      { state: 'starting', port: 50123 },
      { state: 'running', port: 50123 }
    ])
    expect(http.listens).toEqual([50123])
  })

  it('belegter Port ergibt port-in-use ohne zweiten Bind-Versuch', async () => {
    const { endpoint, http, seen } = setup()
    http.failNext('port-in-use')
    expect(await endpoint.start()).toEqual({ state: 'port-in-use', port: 47615 })
    expect(http.listens).toEqual([47615])
    expect(seen.at(-1)).toEqual({ state: 'port-in-use', port: 47615 })
  })

  it('ein anderer Fehler beim Binden ergibt bind-failed', async () => {
    const { endpoint, http } = setup()
    http.failNext('bind-failed')
    expect(await endpoint.start()).toEqual({ state: 'bind-failed', port: 47615 })
  })

  it('läuft → gestoppt gibt den Port frei', async () => {
    const { endpoint, http, seen } = setup()
    await endpoint.start()
    expect(await endpoint.stop()).toEqual({ state: 'stopped' })
    expect(http.closes).toBe(1)
    expect(seen.at(-1)).toEqual({ state: 'stopped' })
  })

  it('Port belegt → gestoppt, ohne etwas zu schließen', async () => {
    const { endpoint, http } = setup()
    http.failNext('port-in-use')
    await endpoint.start()
    expect(await endpoint.stop()).toEqual({ state: 'stopped' })
    expect(http.closes).toBe(0)
  })

  it('Stopp im Zustand aus bleibt aus', async () => {
    const { endpoint, seen } = setup()
    expect(await endpoint.stop()).toEqual({ state: 'off' })
    expect(seen).toEqual([])
  })

  it('gestoppt → startet erneut', async () => {
    const { endpoint, http } = setup()
    await endpoint.start()
    await endpoint.stop()
    expect(await endpoint.start()).toEqual({ state: 'running', port: 47615 })
    expect(http.listens).toEqual([47615, 47615])
  })

  it('zwei Starts zugleich binden einmal; ein Start im Lauf ändert nichts', async () => {
    const { endpoint, http } = setup()
    const [first, second] = await Promise.all([endpoint.start(), endpoint.start()])
    expect(first).toEqual({ state: 'running', port: 47615 })
    expect(second).toEqual({ state: 'running', port: 47615 })
    expect(await endpoint.start()).toEqual({ state: 'running', port: 47615 })
    expect(http.listens).toEqual([47615])
  })

  it('ein Stopp während des Startens wartet den Start ab und stoppt dann', async () => {
    const { endpoint, http } = setup()
    const held = http.holdNext()
    const starting = endpoint.start()
    const stopping = endpoint.stop()
    await vi.waitFor(() => expect(endpoint.state()).toEqual({ state: 'starting', port: 47615 }))
    held.release()
    await starting
    expect(await stopping).toEqual({ state: 'stopped' })
    expect(http.closes).toBe(1)
  })

  it('endet mit der App', async () => {
    const { endpoint, http } = setup()
    await endpoint.start()
    await endpoint.shutdown()
    expect(http.closes).toBe(1)
  })
})

describe('Mit der App starten', () => {
  it('ohne die Einstellung: kein Start und kein Hinweis', async () => {
    const { endpoint, http } = setup()
    await endpoint.startWithApp()
    expect(http.listens).toEqual([])
    expect(await endpoint.takeStartupHint()).toBeNull()
  })

  it('mit der Einstellung: startet beim App-Start, ohne Hinweis', async () => {
    const { endpoint, settings } = setup()
    settings.autoStart = true
    await endpoint.startWithApp()
    expect(endpoint.state()).toEqual({ state: 'running', port: 47615 })
    expect(await endpoint.takeStartupHint()).toBeNull()
  })

  it('mit der Einstellung und belegtem Port: genau ein Hinweis je Start', async () => {
    const { endpoint, http, settings } = setup()
    settings.autoStart = true
    http.failNext('port-in-use')
    await endpoint.startWithApp()
    expect(await endpoint.takeStartupHint()).toEqual({ port: 47615 })
    expect(await endpoint.takeStartupHint()).toBeNull()
  })

  it('ein Fenster, das früh fragt, wartet auf den Start mit der App', async () => {
    const { endpoint, http, settings } = setup()
    settings.autoStart = true
    http.failNext('port-in-use')
    const held = http.holdNext()
    void endpoint.startWithApp()
    const hint = endpoint.takeStartupHint()
    held.release()
    expect(await hint).toEqual({ port: 47615 })
  })

  it('ein belegter Port bei einem Start von Hand gibt keinen Hinweis', async () => {
    const { endpoint, http } = setup()
    await endpoint.startWithApp()
    http.failNext('port-in-use')
    await endpoint.start()
    expect(await endpoint.takeStartupHint()).toBeNull()
  })
})

describe('Token des Rechners', () => {
  it('wird beim ersten Start erzeugt: 32 Zufallsbytes, in der Datei gespeichert', async () => {
    const { endpoint, tokenFile } = setup()
    await endpoint.prepare()
    expect(tokenFile.writes).toHaveLength(1)
    const [token] = tokenFile.writes
    expect(token).toMatch(/^mm_[A-Za-z0-9_-]{43}$/)
    expect(Buffer.from(token!.slice(3), 'base64url')).toHaveLength(32)
  })

  it('bleibt über Starts gleich', async () => {
    const tokenFile = memoryTokenFile(VALID)
    const { endpoint } = setup({ tokenFile })
    await endpoint.prepare()
    expect(tokenFile.writes).toEqual([])
    expect(endpoint.environment()).toMatchObject({ MINIMAP_MCP_TOKEN: VALID })
  })

  it('ersetzt einen fremden Inhalt der Datei durch einen neuen Token', async () => {
    const tokenFile = memoryTokenFile('kein token')
    const { endpoint } = setup({ tokenFile })
    await endpoint.prepare()
    expect(tokenFile.writes).toHaveLength(1)
    expect(tokenFile.content).toMatch(/^mm_/)
  })

  it('„Token erneuern“ schreibt einen neuen, trennt alle Verbindungen, und der alte bekommt 401', async () => {
    const tokenFile = memoryTokenFile(VALID)
    const { endpoint, http } = setup({ tokenFile })
    endpoint.mount('inbox', emptyToolServer())
    await endpoint.start()
    const admit = http.handlers()!.admit
    expect(admit(authorized(VALID))).toMatchObject({ server: 'inbox' })
    expect(await endpoint.renewToken()).toEqual({ ok: true })
    expect(tokenFile.content).not.toBe(VALID)
    expect(http.disconnects).toEqual(['all'])
    expect(admit(authorized(VALID))).toEqual({ reason: 'unauthorized' })
    expect(admit(authorized(tokenFile.content!))).toMatchObject({ server: 'inbox' })
  })

  it('gibt den Token für die Zeile zum Kopieren (07), legt ihn beim ersten Lesen an und folgt dem Erneuern', async () => {
    const tokenFile = memoryTokenFile(VALID)
    const { endpoint } = setup({ tokenFile })
    expect(await endpoint.token()).toBe(VALID)
    await endpoint.renewToken()
    expect(await endpoint.token()).toBe(tokenFile.content)
    const fresh = setup()
    expect(await fresh.endpoint.token()).toMatch(/^mm_[A-Za-z0-9_-]{43}$/)
  })

  it('„Token erneuern“ mit Fehler beim Schreiben behält den alten', async () => {
    const tokenFile = memoryTokenFile(VALID)
    const { endpoint, http } = setup({ tokenFile })
    await endpoint.start()
    tokenFile.failWrites = true
    expect(await endpoint.renewToken()).toEqual({ reason: 'write-failed' })
    expect(http.handlers()!.admit(authorized(VALID))).not.toEqual({ reason: 'unauthorized' })
    expect(http.disconnects).toEqual([])
  })
})

describe('Variablen für Terminals und Sessions', () => {
  it('setzt MINIMAP_MCP_TOKEN und MINIMAP_MCP_PORT, den Port aus den Einstellungen', async () => {
    const tokenFile = memoryTokenFile(VALID)
    const { endpoint, settings } = setup({ tokenFile })
    await endpoint.prepare()
    settings.port = 50000
    expect(endpoint.environment()).toEqual({ MINIMAP_MCP_TOKEN: VALID, MINIMAP_MCP_PORT: '50000' })
  })

  it('nennt, solange der Endpunkt läuft, den gebundenen Port, nicht einen später eingestellten', async () => {
    const tokenFile = memoryTokenFile(VALID)
    const { endpoint, settings } = setup({ tokenFile })
    settings.port = 50123
    await endpoint.start()
    settings.port = 50000
    expect(endpoint.environment()).toEqual({ MINIMAP_MCP_TOKEN: VALID, MINIMAP_MCP_PORT: '50123' })
    await endpoint.stop()
    expect(endpoint.environment()).toEqual({ MINIMAP_MCP_TOKEN: VALID, MINIMAP_MCP_PORT: '50000' })
  })

  it('setzt nichts, solange der Token nicht gelesen ist', () => {
    const { endpoint } = setup()
    expect(endpoint.environment()).toEqual({})
  })
})

describe('Server hinter einem Pfad', () => {
  it('ein eingehängter Server ist erreichbar, ausgehängt ist der Pfad wieder server-disabled', async () => {
    const tokenFile = memoryTokenFile(VALID)
    const { endpoint, http } = setup({ tokenFile })
    await endpoint.start()
    const admit = http.handlers()!.admit
    expect(admit(authorized(VALID))).toEqual({ reason: 'server-disabled' })
    const mounted = endpoint.mount('inbox', emptyToolServer())
    expect(admit(authorized(VALID))).toMatchObject({ server: 'inbox' })
    mounted.dispose()
    expect(admit(authorized(VALID))).toEqual({ reason: 'server-disabled' })
  })
})
