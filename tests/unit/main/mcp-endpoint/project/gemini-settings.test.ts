/**
 * Das Format `.gemini/settings.json` der Einrichtung im Projekt (mcp-server/11, Q11, Q13, ADR 0028): die eigenen
 * Einträge unter `mcpServers` genau wie im Kriterium (gleich wie in `.mcp.json`), die drei Zustände, Einrichten und
 * Entfernen nur der eigenen Einträge. Andere Einstellungen von Gemini CLI und fremde Server bleiben Byte für Byte.
 * Eine Datei mit Kommentaren, die Gemini CLI liest, ist hier ungültig: Minimap schreibt nicht hinein.
 */
import { describe, expect, it } from 'vitest'
import { geminiSettingsFormat } from '@src/main/mcp-endpoint/project/gemini-settings'
import { mcpJsonEntry } from '@src/main/mcp-endpoint/project/mcp-json'

const context = { port: 47615 }
const EXACT =
  '{"type":"http","url":"http://127.0.0.1:${MINIMAP_MCP_PORT:-47615}/mcp/<server>","headers":{"Authorization":"Bearer ${MINIMAP_MCP_TOKEN}","X-Minimap-Folder":"${PWD}"}}'

const exact = (server: string): string => EXACT.replace('<server>', server)
const entries = (text: string | undefined) => geminiSettingsFormat.entries(text, context)
const setUp = (text: string | undefined) => geminiSettingsFormat.setUp(text, context)

const settings = `{
  "general": {
    "vimMode": true
  },
  "ui": { "theme": "GitHub" },
  "mcpServers": {
    "github": {
      "httpUrl": "https://api.githubcopilot.com/mcp/",
      "headers": { "Authorization": "Bearer $GITHUB_TOKEN" }
    }
  },
  "tools": { "sandbox": "docker" }
}
`

describe('Eintrag in .gemini/settings.json', () => {
  it('liegt im Ordner .gemini, den der Kern vor einer neuen Datei anlegt', () => {
    expect(geminiSettingsFormat.file).toBe('.gemini/settings.json')
    expect(geminiSettingsFormat.entry).toBe('.gemini/settings.json')
    expect(geminiSettingsFormat.folder).toBe('.gemini')
  })

  it('ist je Server genau der Eintrag des Kriteriums: url mit type http, Variablen mit Vorgabe für den Port', () => {
    const text = setUp(undefined)!
    const servers = (JSON.parse(text) as { mcpServers: Record<string, unknown> }).mcpServers
    expect(JSON.stringify(servers['minimap-extensions'])).toBe(exact('extensions'))
    expect(JSON.stringify(servers['minimap-inbox'])).toBe(exact('inbox'))
    expect(servers['minimap-inbox']).toEqual(mcpJsonEntry('inbox'))
  })

  it('trägt kein Token, keinen Pfad und keinen stdio-Teil', () => {
    const text = setUp(settings)!
    expect(text).not.toMatch(/mm_[A-Za-z0-9_-]{43}/)
    expect(text).not.toMatch(/"command"|"args"/)
    expect(text).not.toMatch(/\/Users\/|\/home\/|[A-Z]:\\\\/)
  })
})

describe('Zustände der eigenen Einträge', () => {
  it('ohne Datei oder ohne Eintrag mit dem Namen: nicht eingerichtet', () => {
    expect(entries(undefined)).toEqual({ extensions: 'missing', inbox: 'missing' })
    expect(entries(settings)).toEqual({ extensions: 'missing', inbox: 'missing' })
    expect(entries('{"ui": {}}')).toEqual({ extensions: 'missing', inbox: 'missing' })
  })

  it('gleich dem erzeugten: eingerichtet', () => {
    const text = `{"mcpServers":{"minimap-inbox":${exact('inbox')},"minimap-extensions":${exact('extensions')}}}`
    expect(entries(text)).toEqual({ extensions: 'configured', inbox: 'configured' })
  })

  it('Name da, Inhalt anders (etwa das veraltete httpUrl): abweichend', () => {
    const old = '{"mcpServers":{"minimap-inbox":{"httpUrl":"http://127.0.0.1:47615/mcp/inbox"}}}'
    expect(entries(old)).toEqual({ extensions: 'missing', inbox: 'modified' })
  })

  it('kein gültiges JSON oder mcpServers kein Objekt: ungültig', () => {
    expect(entries('{"mcpServers": {')).toBeUndefined()
    expect(entries('{"mcpServers": []}')).toBeUndefined()
    expect(setUp('{ kaputt')).toBeUndefined()
    expect(geminiSettingsFormat.remove('{ kaputt')).toBeUndefined()
  })

  it('mit Kommentaren (Gemini CLI liest sie): ungültig, statt sie beim Schreiben zu verlieren', () => {
    const commented = '{\n  // Thema des Teams\n  "ui": { "theme": "GitHub" }\n}\n'
    expect(entries(commented)).toBeUndefined()
    expect(setUp(commented)).toBeUndefined()
    expect(entries('{\n  "ui": {} /* kurz */\n}')).toBeUndefined()
  })
})

describe('Einrichten', () => {
  it('legt eine fehlende Datei mit nur den eigenen Einträgen an', () => {
    const text = setUp(undefined)!
    expect(text.endsWith('}\n')).toBe(true)
    expect(entries(text)).toEqual({ extensions: 'configured', inbox: 'configured' })
  })

  it('fügt hinter fremden Servern an; andere Einstellungen bleiben Byte für Byte', () => {
    const text = setUp(settings)!
    const end = settings.indexOf('\n  },\n  "tools"')
    expect(text.slice(0, end)).toBe(settings.slice(0, end))
    expect(text.endsWith(settings.slice(end))).toBe(true)
    expect(text).toContain('    },\n    "minimap-extensions": {\n      "type": "http",')
    expect(entries(text)).toEqual({ extensions: 'configured', inbox: 'configured' })
  })

  it('ohne mcpServers: fügt es als letzten Schlüssel an', () => {
    const text = setUp('{\n  "ui": { "theme": "GitHub" }\n}\n')!
    expect(text.startsWith('{\n  "ui": { "theme": "GitHub" },\n  "mcpServers": {\n    "minimap-extensions": {')).toBe(
      true
    )
  })

  it('ändert nichts, wenn beide schon eingerichtet sind', () => {
    const text = setUp(settings)!
    expect(setUp(text)).toBe(text)
  })
})

describe('Entfernen', () => {
  it('löscht nur die eigenen Einträge; fremde Server und Einstellungen bleiben Byte für Byte', () => {
    expect(geminiSettingsFormat.remove(setUp(settings)!)).toBe(settings)
  })

  it('ohne eigene Einträge: der Text bleibt', () => {
    expect(geminiSettingsFormat.remove(settings)).toBe(settings)
  })
})
