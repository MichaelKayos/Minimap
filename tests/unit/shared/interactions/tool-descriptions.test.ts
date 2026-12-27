// Die Beschreibungen der Werkzeuge der Interaktionsseiten (`tool-descriptions.ts`): je Werkzeug genau eine, knapp.
import { describe, expect, it } from 'vitest'
import { readDoc } from '@src/shared/interactions/docs'
import { INTERACTION_TOOLS } from '@src/shared/interactions/mcp'
import { CONTENT_TYPES } from '@src/shared/interactions/mcp-results'
import { TOOL_DESCRIPTIONS } from '@src/shared/interactions/tool-descriptions'

describe('Beschreibungen der Werkzeuge', () => {
  it('beschreibt jedes Werkzeug genau einmal', () => {
    expect(Object.keys(TOOL_DESCRIPTIONS).sort()).toEqual([...INTERACTION_TOOLS].sort())
    for (const tool of INTERACTION_TOOLS) expect(TOOL_DESCRIPTIONS[tool].length, tool).toBeGreaterThan(20)
  })

  it('verlangt die Empfangsbestätigung über ackThrough, ein Lesen bestätigt nichts', () => {
    expect(TOOL_DESCRIPTIONS.wait_for_response).toMatch(/ackThrough/)
    expect(TOOL_DESCRIPTIONS.get_response).toMatch(/ackThrough/)
  })

  // Ticket 46: Die Werkzeugliste nennt jeden Inhaltstyp knapp und verweist für die Einzelheiten auf get_docs; die
  // Form des Blatts compare (Ticket 36) steht seitdem in get_docs quick/compose.
  it('nennt jeden Inhaltstyp in einer knappen Übersicht mit Verweis auf get_docs quick/<typ>', () => {
    const create = TOOL_DESCRIPTIONS.create_interaction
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
