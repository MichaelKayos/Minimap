// Die Beschreibungen für `tools/list` (`tools.ts`): je Kernwerkzeug genau eine, mit Objektschema aus Valibot.
import { describe, expect, it } from 'vitest'
import { interactionToolDescriptors } from '@src/main/adapters/interactions-mcp/tools'
import { INTERACTION_TOOLS } from '@src/shared/interactions/mcp'

describe('Werkzeuge des MCP-Servers', () => {
  it('beschreibt jedes Kernwerkzeug genau einmal mit Objektschema', () => {
    expect(interactionToolDescriptors.map((tool) => tool.name)).toEqual([...INTERACTION_TOOLS])
    for (const tool of interactionToolDescriptors) {
      expect(tool.description.length, tool.name).toBeGreaterThan(20)
      expect(tool.inputSchema, tool.name).toMatchObject({ type: 'object' })
    }
  })

  it('verlangt die Empfangsbestätigung über ackThrough, ein Lesen bestätigt nichts', () => {
    const describe = (name: string) => interactionToolDescriptors.find((tool) => tool.name === name)?.description
    expect(describe('wait_for_response')).toMatch(/ackThrough/)
    expect(describe('get_response')).toMatch(/ackThrough/)
  })
})
