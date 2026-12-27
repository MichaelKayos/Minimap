import { describe, expect, it } from 'vitest'
import { callResultOf, MCP_TEXT_MAX, nextCursorOf, toolsOf } from '@src/main/adapters/mcp-client/reply'

describe('Antworten fremder MCP-Server (ollama-integration/11)', () => {
  it('nimmt nur gültige Werkzeuge, ohne Beschreibung mit leerer', () => {
    const tools = toolsOf({
      tools: [
        { name: 'ok', inputSchema: { type: 'object' } },
        { name: '', inputSchema: {} },
        { name: 'ohne-schema' },
        { name: 'lang', description: 'x'.repeat(5000), inputSchema: {} }
      ]
    })
    expect(tools.map((tool) => tool.name)).toEqual(['ok', 'lang'])
    expect(tools[0]?.description).toBe('')
    expect(tools[1]?.description).toHaveLength(1024)
    expect(toolsOf('kaputt')).toEqual([])
  })

  it('macht aus Teilen der Antwort Text, Bilder und Ressourcen als Hinweis', () => {
    const reply = {
      content: [
        { type: 'text', text: 'eins' },
        { type: 'image', data: 'AAAA', mimeType: 'image/png' },
        { type: 'resource', resource: { uri: 'file:///a', text: 'Inhalt' } },
        { type: 'resource', resource: { uri: 'file:///b', blob: 'AAAA' } },
        { type: 'resource_link', uri: 'https://x', name: 'x' },
        { type: 'neu' }
      ]
    }
    expect(callResultOf(reply)).toEqual({
      text: 'eins\n[image: image/png]\nInhalt\n[resource: file:///b]\n[link: https://x]\n[neu]'
    })
  })

  it('ohne Inhalt der strukturierte Teil als JSON; isError wird ein gemeldeter Fehler; zu lang gekürzt', () => {
    expect(callResultOf({ structuredContent: { a: 1 } })).toEqual({ text: '{"a":1}' })
    expect(callResultOf({ content: [{ type: 'text', text: 'nein' }], isError: true })).toEqual({
      text: 'nein',
      failed: true
    })
    const long = callResultOf({ content: [{ type: 'text', text: 'y'.repeat(MCP_TEXT_MAX + 5) }] })
    expect('text' in long && long.text.endsWith('\n[truncated]')).toBe(true)
    expect(callResultOf({ content: 'kein Feld' })).toEqual({ reason: 'invalid-reply' })
  })

  it('liest den Zeiger auf die nächste Seite nur als Text', () => {
    expect(nextCursorOf({ tools: [], nextCursor: 'seite-2' })).toBe('seite-2')
    expect(nextCursorOf({ tools: [], nextCursor: 2 })).toBeUndefined()
    expect(nextCursorOf({ tools: [] })).toBeUndefined()
    expect(nextCursorOf(null)).toBeUndefined()
    expect(nextCursorOf(['nextCursor'])).toBeUndefined()
  })
})
