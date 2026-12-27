/**
 * Der stdio-Server (design-studio/24, erweiterungen/17) mit Bildern und Hinweisen (agenten-zugriff/06): `tools/list`
 * gibt `annotations` wie angegeben aus, ein Werkzeug ohne bleibt ohne; Bilder kommen als Inhalt `image` nach dem Text.
 */
import { describe, expect, it } from 'vitest'
import { answerMcpLine, type McpTool } from '@src/shared/mcp/stdio-server'

const tools: McpTool[] = [
  { name: 'schlicht', description: 'Ohne Hinweise.', inputSchema: { type: 'object' } },
  {
    name: 'bild',
    description: 'Mit Bild.',
    inputSchema: { type: 'object' },
    annotations: { readOnlyHint: true, openWorldHint: false }
  }
]

const server = {
  name: 'minimap-test',
  tools,
  call: async (tool: string) =>
    tool === 'bild'
      ? { ok: true as const, result: { width: 1 }, images: [{ mimeType: 'image/png' as const, data: 'iVBORw0KGgo=' }] }
      : tool === 'schlicht'
        ? { ok: true as const }
        : { reason: 'unknown-tool' }
}

const line = (id: number, method: string, params?: unknown) => JSON.stringify({ jsonrpc: '2.0', id, method, params })

describe('stdio-Server mit Bildern und Hinweisen', () => {
  it('tools/list gibt Hinweise aus, wo angegeben, sonst keine', async () => {
    const answer = (await answerMcpLine(line(1, 'tools/list'), server)) as { result: { tools: McpTool[] } }
    expect(answer.result.tools[0]).not.toHaveProperty('annotations')
    expect(answer.result.tools[1]?.annotations).toEqual({ readOnlyHint: true, openWorldHint: false })
  })

  it('schickt Bilder als Inhalt image nach dem Textblock', async () => {
    const answer = await answerMcpLine(line(2, 'tools/call', { name: 'bild', arguments: {} }), server)
    expect(answer).toEqual({
      jsonrpc: '2.0',
      id: 2,
      result: {
        content: [
          { type: 'text', text: '{"width":1}' },
          { type: 'image', mimeType: 'image/png', data: 'iVBORw0KGgo=' }
        ]
      }
    })
  })

  it('ohne Bilder bleibt es beim Textblock; ein Grund bleibt isError mit Text', async () => {
    expect(await answerMcpLine(line(3, 'tools/call', { name: 'schlicht' }), server)).toMatchObject({
      result: { content: [{ type: 'text', text: '{"accepted":true}' }] }
    })
    expect(await answerMcpLine(line(4, 'tools/call', { name: 'fremd' }), server)).toMatchObject({
      result: { isError: true, content: [{ type: 'text', text: 'refused: unknown-tool' }] }
    })
  })
})
