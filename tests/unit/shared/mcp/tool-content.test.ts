/** Inhalte einer MCP-Antwort (agenten-zugriff/06): Größe in Byte und Reihenfolge Text, dann Bilder. */
import { describe, expect, it } from 'vitest'
import { mcpContent, replyBytes } from '@src/shared/mcp/tool-content'

describe('Größe einer Antwort', () => {
  it('zählt Text in UTF-8, den strukturierten Wert als JSON und Bilder in base64', () => {
    expect(replyBytes({ text: 'ä' })).toBe(2)
    expect(replyBytes({ text: '', structured: { a: 1 } })).toBe('{"a":1}'.length)
    expect(replyBytes({ text: '', images: [{ mimeType: 'image/png', data: 'AAAA' }] })).toBe(4 + 'image/png'.length)
  })
})

describe('Inhalte nach MCP', () => {
  it('zuerst der Text, danach die Bilder; ohne Bilder nur der Text', () => {
    expect(mcpContent('t')).toEqual([{ type: 'text', text: 't' }])
    expect(mcpContent('t', [{ mimeType: 'image/webp', data: 'AA==' }])).toEqual([
      { type: 'text', text: 't' },
      { type: 'image', mimeType: 'image/webp', data: 'AA==' }
    ])
  })
})
