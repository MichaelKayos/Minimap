// Die Werkzeuge der Interaktionsseiten, wie `tools/list` des Servers `minimap` sie nennt (agenten-zugriff/26, 28).
import { describe, expect, it } from 'vitest'
import { agentApiTools } from '@src/shared/agent-api/mcp-face'
import { interactionOperations } from '@src/shared/plugins/interactions/operations'

const listedTool = (name: string) => agentApiTools(interactionOperations).find((tool) => tool.name === name)!

describe('Werkzeugliste der Interaktionsseiten', () => {
  it('beschreibt in der Werkzeugliste das Kurzformat und nur die Typen mit Handler', () => {
    const create = listedTool('interactions_create')
    expect(create.description).toContain('{optionId}')
    expect(create.inputSchema['required']).toEqual(['requestKey', 'content'])
    expect(create.inputSchema['properties']).toMatchObject({
      content: {
        type: 'object',
        required: ['type'],
        properties: {
          type: {
            enum: [
              'custom',
              'choice',
              'compose',
              'budget',
              'scope',
              'sources',
              'matrix',
              'batch',
              'bug',
              'handoff',
              'style',
              'architecture',
              'quiz',
              'api',
              'grilling',
              'report',
              'database',
              'failure',
              'impact',
              'access',
              'adr',
              'component'
            ]
          }
        },
        additionalProperties: true
      }
    })
  })

  it('nennt die Pflichtfelder von define-component und die Themen der Dokumentation', () => {
    const define = listedTool('interactions_define-component')
    expect(define.inputSchema['required']).toEqual(['requestKey', 'action', 'definition'])
    const docs = listedTool('interactions_docs')
    expect(docs.inputSchema['properties']).toMatchObject({ path: { enum: expect.arrayContaining(['skill']) } })
  })
})
