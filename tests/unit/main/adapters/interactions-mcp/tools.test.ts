// Die Beschreibungen für `tools/list` (`tools.ts`): je Kernwerkzeug genau eine, mit Objektschema aus Valibot.
import { describe, expect, it } from 'vitest'
import { interactionToolDescriptors } from '@src/main/adapters/interactions-mcp/tools'
import { readDoc } from '@src/shared/interactions/docs'
import { INTERACTION_TOOLS } from '@src/shared/interactions/mcp'
import { CONTENT_TYPES } from '@src/shared/interactions/mcp-results'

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

  // Ticket 46: Die Werkzeugliste nennt jeden Inhaltstyp knapp und verweist für die Einzelheiten auf get_docs; die
  // Form des Blatts compare (Ticket 36) steht seitdem in get_docs quick/compose.
  it('nennt jeden Inhaltstyp in einer knappen Übersicht mit Verweis auf get_docs quick/<typ>', () => {
    const create = interactionToolDescriptors.find((tool) => tool.name === 'create_interaction')?.description ?? ''
    for (const type of CONTENT_TYPES) expect(create, type).toContain(`${type} (`)
    expect(create).toContain('get_docs {path:"quick/<type>"}')
    expect(create).toContain('{optionId}')
    expect(create.length).toBeLessThan(2_000)
  })

  it('beschreibt das Blatt compare mit zwei Fassungen und der gewählten ID als Wert in get_docs (Ticket 36)', () => {
    const doc = readDoc('quick/compose')
    if (!('value' in doc)) throw new Error('kein Abschnitt quick/compose')
    const compare = (doc.value['nodes'] as { kind: string; node?: { versions?: unknown[] }; note?: string }[]).find(
      (each) => each.kind === 'compare'
    )
    expect(compare?.node?.versions).toHaveLength(2)
    expect(compare?.note).toMatch(/chosen version id/)
  })
})
