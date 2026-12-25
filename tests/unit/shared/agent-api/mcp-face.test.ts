import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { AGENT_API_VERSION, toolNameOf } from '@src/shared/agent-api/define-operation'
import { agentApiReply, agentApiTools, envelopeOf, operationOfTool } from '@src/shared/agent-api/mcp-face'
import { MCP_REPLY_MAX_BYTES } from '@src/shared/mcp/tool-content'
import { echo, EXAMPLE_OPERATIONS, peek } from '@tests/support/agent-api-example'

describe('MCP-Gesicht der Agenten-API (agenten-zugriff/14)', () => {
  it('Werkzeugname aus der Kennung: Punkt wird Unterstrich, und zurück', () => {
    expect(toolNameOf('view.show')).toBe('view_show')
    expect(operationOfTool(EXAMPLE_OPERATIONS, 'demo_peek')).toBe(peek)
    expect(operationOfTool(EXAMPLE_OPERATIONS, 'demo.peek')).toBeUndefined()
  })

  it('Werkzeuge mit Schemas aus Valibot und Annotationen aus der Wirkung', () => {
    const [echoTool, peekTool] = agentApiTools(EXAMPLE_OPERATIONS)
    expect(echoTool).toMatchObject({
      name: 'demo_echo',
      description: 'Echoes the text.',
      inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] },
      outputSchema: { type: 'object' },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
    })
    // Zeigen: `readOnlyHint` fehlt (agenten-zugriff/10).
    expect(peekTool?.annotations).toEqual({
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false
    })
    expect(JSON.stringify(echoTool?.inputSchema)).not.toContain('$schema')
  })

  it('ein eigenes veröffentlichtes Schema steht in tools/list, das Ausgabeschema bleibt (agenten-zugriff/30)', () => {
    const publishedInput = { type: 'object', required: ['text'], properties: { text: { description: 'grob' } } }
    const [own] = agentApiTools([{ ...echo, publishedInput }])
    const [derived] = agentApiTools([echo])
    expect(own?.inputSchema).toEqual(publishedInput)
    expect(own?.outputSchema).toEqual(derived?.outputSchema)
  })

  it('die Hülle nimmt Wert und Grund mit Fassung, sonst nichts', () => {
    const envelope = envelopeOf(peek)
    expect(v.is(envelope, { apiVersion: AGENT_API_VERSION, ok: true, result: { width: 3 } })).toBe(true)
    expect(v.is(envelope, { apiVersion: AGENT_API_VERSION, ok: false, reason: 'no-window' })).toBe(true)
    expect(v.is(envelope, { apiVersion: AGENT_API_VERSION, ok: false, reason: 'access-pending' })).toBe(true)
    expect(v.is(envelope, { apiVersion: AGENT_API_VERSION, ok: false, reason: 'erfunden' })).toBe(false)
    expect(v.is(envelope, { ok: true, result: { width: 3 } })).toBe(false)
  })

  it('Wert in der Hülle mit Textfassung; Grund als isError mit Fassung', () => {
    expect(agentApiReply({ ok: true, value: { said: 'hallo' } })).toEqual({
      isError: false,
      structured: { apiVersion: AGENT_API_VERSION, ok: true, result: { said: 'hallo' } },
      text: '{"said":"hallo"}'
    })
    expect(agentApiReply({ ok: true, value: { said: 'x' }, text: 'Datei · a.ts' }).text).toBe('Datei · a.ts')
    expect(agentApiReply({ reason: 'access-pending' })).toEqual({
      isError: true,
      structured: { apiVersion: AGENT_API_VERSION, ok: false, reason: 'access-pending' },
      text: 'refused: access-pending'
    })
  })

  it('über der Obergrenze antwortet der Server selbst reply-too-large', () => {
    const reply = agentApiReply({ ok: true, value: { said: 'x'.repeat(MCP_REPLY_MAX_BYTES) } })
    expect(reply.isError).toBe(true)
    expect(reply.structured).toEqual({ apiVersion: AGENT_API_VERSION, ok: false, reason: 'reply-too-large' })
    expect(v.is(envelopeOf(echo), reply.structured)).toBe(true)
  })
})
