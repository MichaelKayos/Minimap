/** Der Abschnitt *Client-Tokens* ohne DOM (agenten-zugriff/15, Q3): Name und Eintrag für einen fremden Client. */
import { describe, expect, it } from 'vitest'
import { clientEntrySnippet, clientNameValid } from '@src/renderer/src/agent-access/client-tokens'

describe('Client-Tokens in der Oberfläche', () => {
  it('der Eintrag nennt nur Variablen, die Kopfzeile X-Minimap-Client und den Server minimap am Endpunkt', () => {
    const entry = JSON.parse(clientEntrySnippet(47615))
    expect(entry).toEqual({
      mcpServers: {
        minimap: {
          type: 'http',
          url: 'http://127.0.0.1:47615/mcp/minimap',
          headers: {
            Authorization: 'Bearer ${MINIMAP_MCP_TOKEN}',
            'X-Minimap-Client': '${MINIMAP_CLIENT_TOKEN}'
          }
        }
      }
    })
    expect(clientEntrySnippet(47615)).not.toMatch(/mmc?_[A-Za-z0-9_-]{8}/)
  })

  it('ein Name ist nicht leer und höchstens 80 Zeichen lang', () => {
    expect(clientNameValid('Codex')).toBe(true)
    expect(clientNameValid('   ')).toBe(false)
    expect(clientNameValid('x'.repeat(81))).toBe(false)
  })
})
