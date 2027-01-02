/** Die Operationen der Interaktionsseiten im Katalog (agenten-zugriff/26): Namen, Schemas, Gründe und Texte. */
import { describe, expect, it } from 'vitest'
import { AGENT_OPERATIONS } from '@src/shared/agent-api/catalog'
import { AGENT_API_VERSION } from '@src/shared/agent-api/define-operation'
import { agentApiTools } from '@src/shared/agent-api/mcp-face'
import { INTERACTION_TOOLS, interactionInputSchemas } from '@src/shared/interactions/mcp'
import { inOperationWords, newToolName, OPERATION_OF_TOOL } from '@src/shared/interactions/operation-names'
import { INTERACTION_REASONS } from '@src/shared/interactions/reasons'
import { contentFrame } from '@src/shared/interactions/tool-descriptions'
import { corePlugins } from '@src/shared/plugins'
import { interactionOperations } from '@src/shared/plugins/interactions/operations'

describe('Operationen der Erweiterung interactions', () => {
  it('der Katalog nennt je Werkzeug eine, mit genau dessen Eingabe, nur für eigene Läufe', () => {
    expect(AGENT_API_VERSION).toBe('1.28')
    expect(interactionOperations).toHaveLength(INTERACTION_TOOLS.length)
    for (const tool of INTERACTION_TOOLS) {
      const operation = AGENT_OPERATIONS.find(({ id }) => id === OPERATION_OF_TOOL[tool])
      expect(operation?.input, tool).toBe(interactionInputSchemas[tool])
      expect(operation, tool).toMatchObject({ access: 'view', callers: 'own-runs' })
    }
  })

  it('hängen erst am Vertrag, nicht an den Daten im Einstieg der Oberfläche', () => {
    expect(corePlugins.find(({ id }) => id === 'interactions')?.operations).toBeUndefined()
  })

  it('jeder Grund des Vertrags ist einer der Operation; invalid_input heißt invalid-input', () => {
    const own = INTERACTION_REASONS.filter((reason) => reason !== 'invalid_input')
    for (const { reasons } of interactionOperations) expect(Object.keys(reasons)).toEqual(own)
  })

  it('Werkzeuge mit gültigen Namen, neuen Namen in der Beschreibung und dem kleinen Schema des Inhalts', () => {
    const tools = agentApiTools(interactionOperations)
    for (const { name, description } of tools) {
      expect(`mcp__minimap__${name}`).toMatch(/^[a-zA-Z0-9_-]{1,64}$/)
      for (const old of INTERACTION_TOOLS) expect(description).not.toContain(old)
    }
    const create = tools.find(({ name }) => name === newToolName('create_interaction'))
    expect(create?.inputSchema).toMatchObject({ required: expect.arrayContaining(['requestKey']) })
    expect(create?.description).toContain('Errors carry reason and detail {path, rule, docs}')
    expect(create?.inputSchema['properties']).toMatchObject({ content: contentFrame })
    // Teilersetzungen (agent-driven-interactions/17): `content` ist beim Ändern nicht Pflicht.
    const update = tools.find(({ name }) => name === newToolName('update_interaction'))
    expect(update?.inputSchema['required']).not.toContain('content')
    expect(update?.inputSchema['properties']).toMatchObject({ sections: { type: 'array' } })
  })

  it('übersetzt nur Minimaps Namen; der Skill behält seinen', () => {
    expect(inOperationWords('get_docs, create_interaction: invalid_input {reason,path,rule?,docs?}')).toBe(
      'interactions_docs, interactions_create: invalid-input {reason,detail:{path,rule?,docs?}}'
    )
    expect(inOperationWords('skill minimap-interactions')).toBe('skill minimap-interactions')
  })
})
