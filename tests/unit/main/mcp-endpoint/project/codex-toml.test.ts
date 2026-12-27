/**
 * Das Format `.codex/config.toml` der Einrichtung im Projekt (mcp-server/10, Q11, Q13, ADR 0028): die Tabellen
 * `[mcp_servers.minimap-extensions]` und `[mcp_servers.minimap-inbox]` genau wie im Kriterium, mit dem Port fest aus
 * den Einstellungen; die drei Zustände, ein anderer Port ist *abweichend*. Alles außer den eigenen Tabellen bleibt Byte
 * für Byte: Kommentare, fremde `[mcp_servers.*]`, Schlüssel oben, CRLF. Was der Leser nicht sicher als eigene Tabelle
 * erkennt (Inline-Tabelle, gepunktete Schlüssel, Untertabellen), ist ungültig statt geraten.
 */
import { parse } from 'smol-toml'
import { describe, expect, it } from 'vitest'
import { codexEntry, codexTomlFormat } from '@src/main/mcp-endpoint/project/codex-toml'

const context = { port: 47615 }
const entries = (text: string | undefined, port = 47615) => codexTomlFormat.entries(text, { port })
const setUp = (text: string | undefined, port = 47615) => codexTomlFormat.setUp(text, { port })

const table = (server: string, port = 47615): string =>
  `[mcp_servers.minimap-${server}]\n` +
  `url = "http://127.0.0.1:${port}/mcp/${server}"\n` +
  'bearer_token_env_var = "MINIMAP_MCP_TOKEN"\n' +
  'env_http_headers = { "X-Minimap-Folder" = "PWD" }\n'

const team = `# Codex im Team: Modell und Server
model = "o4-mini"  # schnell genug

[mcp_servers.github]
url = "https://api.githubcopilot.com/mcp/"
bearer_token_env_var = "GITHUB_TOKEN"

# Lokale Dokumentation
[mcp_servers.docs]
command = "npx"
args = [
  "-y", # Kommentar in der Liste
  "docs-mcp",
]
`

describe('Eintrag in .codex/config.toml', () => {
  it('ist je Server genau die Tabelle des Kriteriums, der Port fest aus den Einstellungen', () => {
    expect(setUp(undefined)).toBe(`${table('extensions')}\n${table('inbox')}`)
    expect(codexEntry('inbox', 47700)).toEqual({
      url: 'http://127.0.0.1:47700/mcp/inbox',
      bearer_token_env_var: 'MINIMAP_MCP_TOKEN',
      env_http_headers: { 'X-Minimap-Folder': 'PWD' }
    })
    expect(parse(setUp(undefined)!)).toEqual({
      mcp_servers: {
        'minimap-extensions': codexEntry('extensions', 47615),
        'minimap-inbox': codexEntry('inbox', 47615)
      }
    })
  })

  it('trägt kein Token, keinen Pfad und keinen stdio-Teil', () => {
    const text = setUp(team)!
    expect(text).not.toMatch(/mm_[A-Za-z0-9_-]{43}/)
    expect(text.slice(team.length)).not.toMatch(/command|args/)
    expect(text).not.toMatch(/\/Users\/|\/home\/|[A-Z]:\\/)
  })
})

describe('Zustände der eigenen Tabellen', () => {
  it('ohne Datei oder ohne Tabelle mit dem Namen: nicht eingerichtet', () => {
    expect(entries(undefined)).toEqual({ extensions: 'missing', inbox: 'missing' })
    expect(entries(team)).toEqual({ extensions: 'missing', inbox: 'missing' })
    expect(entries('')).toEqual({ extensions: 'missing', inbox: 'missing' })
  })

  it('gleich der erzeugten: eingerichtet, auch mit anderer Schreibweise', () => {
    const other =
      '[ mcp_servers . "minimap-extensions" ]\nenv_http_headers."X-Minimap-Folder" = "PWD"\n' +
      'bearer_token_env_var = \'MINIMAP_MCP_TOKEN\'\nurl = "http://127.0.0.1:47615/mcp/extensions"\n'
    expect(entries(other + '\n' + table('inbox'))).toEqual({ extensions: 'configured', inbox: 'configured' })
  })

  it('ein anderer Port in der Datei: abweichend, Einrichten bietet den aktuellen an', () => {
    const old = `${table('extensions', 47000)}\n${table('inbox', 47000)}`
    expect(entries(old)).toEqual({ extensions: 'modified', inbox: 'modified' })
    expect(entries(old, 47000)).toEqual({ extensions: 'configured', inbox: 'configured' })
    expect(setUp(old)).toBe(`${table('extensions')}\n${table('inbox')}`)
  })

  it('Name da, Inhalt anders: abweichend', () => {
    expect(entries('[mcp_servers.minimap-inbox]\nurl = "http://127.0.0.1:47615/mcp/inbox"\n')).toEqual({
      extensions: 'missing',
      inbox: 'modified'
    })
  })

  it('kein gültiges TOML: ungültig, nichts wird gesetzt oder entfernt', () => {
    expect(entries('[mcp_servers.github\nurl = 1')).toBeUndefined()
    expect(entries('a = 1\na = 2\n')).toBeUndefined()
    expect(setUp('model = ')).toBeUndefined()
    expect(codexTomlFormat.remove('model = ')).toBeUndefined()
  })

  it('eigene Einträge, die keine eigene Tabelle sind, gelten als ungültig statt geraten', () => {
    expect(entries('mcp_servers.minimap-inbox.url = "x"\n')).toBeUndefined()
    expect(entries('[mcp_servers]\nminimap-inbox = { url = "x" }\n')).toBeUndefined()
    expect(
      entries('[mcp_servers.minimap-inbox]\nurl = "x"\n[mcp_servers.minimap-inbox.env]\nA = "1"\n')
    ).toBeUndefined()
    expect(entries('[[mcp_servers.minimap-inbox]]\nurl = "x"\n')).toBeUndefined()
  })

  it('mcp_servers als Inline-Tabelle: Einrichten ginge nicht ohne sie zu ändern, also ungültig', () => {
    expect(setUp('mcp_servers = { github = { url = "x" } }\n')).toBeUndefined()
  })
})

describe('Einrichten', () => {
  it('hängt an fremde Tabellen an; der Text davor bleibt Byte für Byte', () => {
    const text = setUp(team)!
    expect(text).toBe(`${team}\n${table('extensions')}\n${table('inbox')}`)
    expect(entries(text)).toEqual({ extensions: 'configured', inbox: 'configured' })
  })

  it('ersetzt eine abweichende Tabelle an ihrer Stelle; Kommentare und Tabellen danach bleiben', () => {
    const changed =
      '# oben\n[mcp_servers.minimap-extensions]\nurl = "alt" # von Hand\n\n# gehört zu github\n' +
      '[mcp_servers.github]\nurl = "https://x"\n'
    const text = setUp(changed)!
    expect(text).toBe(
      `# oben\n${table('extensions')}\n# gehört zu github\n[mcp_servers.github]\nurl = "https://x"\n\n${table('inbox')}`
    )
  })

  it('hält CRLF und eine Datei ohne Zeilenende am Schluss', () => {
    const crlf = 'model = "o4-mini"\r\n[mcp_servers.github]\r\nurl = "https://x"'
    const text = setUp(crlf)!
    expect(text.startsWith(`${crlf}\r\n\r\n[mcp_servers.minimap-extensions]\r\nurl = `)).toBe(true)
    expect(text).not.toMatch(/[^\r]\n/)
    expect(entries(text)).toEqual({ extensions: 'configured', inbox: 'configured' })
  })

  it('Klammern und Zeichen in Strings und mehrzeiligen Listen zählen nicht als Kopf', () => {
    const tricky =
      'notes = """\n[mcp_servers.minimap-inbox]\n"""\nmatrix = [\n  [1],\n  ["]"],\n]\n' + "path = 'C:\\[x]'\n"
    expect(entries(tricky)).toEqual({ extensions: 'missing', inbox: 'missing' })
    const text = setUp(tricky)!
    expect(text.startsWith(tricky)).toBe(true)
    expect(codexTomlFormat.remove(text)).toBe(tricky)
  })

  it('ändert nichts, wenn beide schon eingerichtet sind', () => {
    const text = setUp(team)!
    expect(setUp(text)).toBe(text)
  })
})

describe('Entfernen', () => {
  it('löscht nur die eigenen Tabellen; Kommentare und fremde Tabellen bleiben Byte für Byte', () => {
    expect(codexTomlFormat.remove(setUp(team)!)).toBe(team)
  })

  it('ohne eigene Tabellen: der Text bleibt', () => {
    expect(codexTomlFormat.remove(team)).toBe(team)
  })

  it('eine eigene Tabelle mitten in der Datei: der Kommentar vor der nächsten bleibt', () => {
    const middle = `model = "x"\n\n${table('inbox')}\n# danach\n[mcp_servers.github]\nurl = "https://x"\n`
    expect(codexTomlFormat.remove(middle)).toBe('model = "x"\n\n# danach\n[mcp_servers.github]\nurl = "https://x"\n')
  })

  it('eine neu angelegte Datei wird leer', () => {
    expect(codexTomlFormat.remove(setUp(undefined, context.port)!)).toBe('')
  })
})
