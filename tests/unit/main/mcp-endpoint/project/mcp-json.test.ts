/**
 * Das Format `.mcp.json` der Einrichtung im Projekt (mcp-server/08, Q12, Q13, ADR 0028): der Eintrag genau wie im
 * Kriterium, die drei Zustände, Einrichten und Entfernen nur der eigenen Einträge. Alles außer dem eigenen Eintrag
 * bleibt Byte für Byte: Einrückung (Tabs), Zeilenenden (CRLF), Reihenfolge, fremde Server und Schlüssel außer
 * `mcpServers`.
 */
import { describe, expect, it } from 'vitest'
import { mcpJsonEntry, mcpJsonFormat } from '@src/main/mcp-endpoint/project/mcp-json'

const context = { port: 47615 }
const EXACT =
  '{"type":"http","url":"http://127.0.0.1:${MINIMAP_MCP_PORT:-47615}/mcp/<server>","headers":{"Authorization":"Bearer ${MINIMAP_MCP_TOKEN}","X-Minimap-Folder":"${PWD}"}}'

const exact = (server: string): string => EXACT.replace('<server>', server)
const entries = (text: string | undefined) => mcpJsonFormat.entries(text, context)
const setUp = (text: string | undefined) => mcpJsonFormat.setUp(text, context)

const team = `{
  "mcpServers": {
    "github": {
      "type": "http",
      "url": "https://api.githubcopilot.com/mcp/"
    }
  }
}
`

describe('Eintrag in .mcp.json', () => {
  it('ist je Server genau der Eintrag des Kriteriums', () => {
    expect(JSON.stringify(mcpJsonEntry('extensions'))).toBe(exact('extensions'))
    expect(JSON.stringify(mcpJsonEntry('inbox'))).toBe(exact('inbox'))
  })

  it('trägt kein Token, keinen Pfad und keinen stdio-Teil', () => {
    const text = setUp(team)!
    expect(text).not.toMatch(/mm_[A-Za-z0-9_-]{43}/)
    expect(text).not.toMatch(/"command"|"args"/)
    expect(text).not.toMatch(/\/Users\/|\/home\/|[A-Z]:\\\\/)
  })
})

describe('Zustände der eigenen Einträge', () => {
  it('ohne Datei: beide nicht eingerichtet', () => {
    expect(entries(undefined)).toEqual({ extensions: 'missing', inbox: 'missing' })
  })

  it('ohne Eintrag mit dem Namen: nicht eingerichtet, auch ohne mcpServers', () => {
    expect(entries(team)).toEqual({ extensions: 'missing', inbox: 'missing' })
    expect(entries('{"other": 1}')).toEqual({ extensions: 'missing', inbox: 'missing' })
  })

  it('gleich dem erzeugten: eingerichtet, auch mit anderer Reihenfolge der Schlüssel', () => {
    const reordered = `{"mcpServers":{"minimap-extensions":${exact('extensions')},"minimap-inbox":{"headers":{"X-Minimap-Folder":"\${PWD}","Authorization":"Bearer \${MINIMAP_MCP_TOKEN}"},"url":"http://127.0.0.1:\${MINIMAP_MCP_PORT:-47615}/mcp/inbox","type":"http"}}}`
    expect(entries(reordered)).toEqual({ extensions: 'configured', inbox: 'configured' })
  })

  it('Name da, Inhalt anders: abweichend', () => {
    const changed = `{"mcpServers":{"minimap-extensions":{"type":"http","url":"http://127.0.0.1:48000/mcp/extensions"}}}`
    expect(entries(changed)).toEqual({ extensions: 'modified', inbox: 'missing' })
  })

  it('kein gültiges JSON, kein Objekt oder mcpServers kein Objekt: ungültig', () => {
    expect(entries('{"mcpServers": {')).toBeUndefined()
    expect(entries('[]')).toBeUndefined()
    expect(entries('{"mcpServers": []}')).toBeUndefined()
    expect(entries('')).toBeUndefined()
    expect(setUp('{ kaputt')).toBeUndefined()
    expect(mcpJsonFormat.remove('{ kaputt')).toBeUndefined()
  })

  it('ein doppelter eigener Name gilt als ungültig, statt einen von beiden zu raten', () => {
    expect(entries(`{"mcpServers":{"minimap-inbox":{},"minimap-inbox":{}}}`)).toBeUndefined()
    expect(entries(`{"mcpServers":{},"mcpServers":{}}`)).toBeUndefined()
  })
})

describe('Einrichten', () => {
  it('legt eine fehlende Datei mit nur den eigenen Einträgen an', () => {
    const text = setUp(undefined)!
    expect(JSON.parse(text)).toEqual({
      mcpServers: { 'minimap-extensions': mcpJsonEntry('extensions'), 'minimap-inbox': mcpJsonEntry('inbox') }
    })
    expect(text.endsWith('}\n')).toBe(true)
    expect(entries(text)).toEqual({ extensions: 'configured', inbox: 'configured' })
  })

  it('fügt hinter fremden Servern an; der Text davor und danach bleibt Byte für Byte', () => {
    const text = setUp(team)!
    const end = team.indexOf('\n  }\n}')
    expect(text.slice(0, end)).toBe(team.slice(0, end))
    expect(text.endsWith(team.slice(end))).toBe(true)
    expect(text).toContain('    },\n    "minimap-extensions": {\n      "type": "http",')
    expect(entries(text)).toEqual({ extensions: 'configured', inbox: 'configured' })
  })

  it('hält Tabs, CRLF und Schlüssel außer mcpServers; Entfernen gibt den Text Byte für Byte zurück', () => {
    const tabs =
      '{\r\n\t"$schema": "x",\r\n\t"mcpServers": {\r\n\t\t"github": { "url": "https://x" }\r\n\t},\r\n\t"zuletzt": [1, 2]\r\n}\r\n'
    const text = setUp(tabs)!
    expect(text).toContain('\r\n\t\t"minimap-inbox": {\r\n\t\t\t"type": "http",\r\n')
    expect(text).not.toMatch(/[^\r]\n/)
    expect(
      text.startsWith('{\r\n\t"$schema": "x",\r\n\t"mcpServers": {\r\n\t\t"github": { "url": "https://x" },')
    ).toBe(true)
    expect(text.endsWith('\r\n\t},\r\n\t"zuletzt": [1, 2]\r\n}\r\n')).toBe(true)
    expect(mcpJsonFormat.remove(text)).toBe(tabs)
  })

  it('ohne mcpServers: fügt es als letzten Schlüssel an, eine BOM bleibt', () => {
    const plain = '﻿{\n    "andere": true\n}'
    const text = setUp(plain)!
    expect(text.startsWith('﻿{\n    "andere": true,\n    "mcpServers": {\n        "minimap-extensions": {')).toBe(true)
    expect(text.endsWith('\n    }\n}')).toBe(true)
  })

  it('in ein leeres mcpServers: eingerückt wie die Datei', () => {
    const text = setUp('{\n  "mcpServers": {}\n}\n')!
    expect(text.startsWith('{\n  "mcpServers": {\n    "minimap-extensions": {\n      "type": "http"')).toBe(true)
  })

  it('ersetzt einen abweichenden Eintrag an seiner Stelle; der Rest bleibt', () => {
    const changed = '{\n  "mcpServers": {\n    "minimap-extensions": { "url": "alt" },\n    "github": {}\n  }\n}\n'
    const text = setUp(changed)!
    expect(text.startsWith('{\n  "mcpServers": {\n    "minimap-extensions": {\n      "type": "http",')).toBe(true)
    expect(text).toContain('\n    },\n    "github": {},\n    "minimap-inbox": {')
    expect(entries(text)).toEqual({ extensions: 'configured', inbox: 'configured' })
  })

  it('ändert nichts, wenn beide schon eingerichtet sind', () => {
    const text = setUp(team)!
    expect(setUp(text)).toBe(text)
  })
})

describe('Entfernen', () => {
  it('löscht nur minimap-extensions und minimap-inbox; fremde Server bleiben', () => {
    expect(mcpJsonFormat.remove(setUp(team)!)).toBe(team)
  })

  it('ein leeres mcpServers bleibt als leeres Objekt stehen', () => {
    const text = setUp(undefined)!
    expect(mcpJsonFormat.remove(text)).toBe('{\n  "mcpServers": {}\n}\n')
  })

  it('ein eigener Eintrag zuerst: das Komma dahinter geht mit, der fremde bleibt', () => {
    const first = '{"mcpServers": {"minimap-inbox": {"x": 1}, "github": {"y": 2}}, "z": 3}'
    expect(mcpJsonFormat.remove(first)).toBe('{"mcpServers": {"github": {"y": 2}}, "z": 3}')
  })

  it('ohne eigene Einträge: der Text bleibt', () => {
    expect(mcpJsonFormat.remove(team)).toBe(team)
    expect(mcpJsonFormat.remove('{"a": 1}')).toBe('{"a": 1}')
  })
})

describe('Server minimap (agenten-zugriff/14)', () => {
  it('kommt nicht in die Projektdatei: Einrichten schreibt nur extensions und inbox (ADR 0028, erst Ticket 12)', () => {
    const written = setUp(undefined)
    expect(written).toBeDefined()
    expect(written).toContain('minimap-extensions')
    expect(written).toContain('minimap-inbox')
    expect(written).not.toContain('minimap-minimap')
    expect(written).not.toContain('/mcp/minimap')
  })
})
