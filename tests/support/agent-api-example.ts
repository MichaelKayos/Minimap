/**
 * Ein Beispielkatalog der Agenten-API für Tests (agenten-zugriff/14): Der echte Katalog hat noch keine Operationen
 * des Fachs. `demo.echo` liest (Ansicht) und wiederholt den Text `times` mal, `demo.peek` braucht „Sehen“ und kann `no-window` antworten.
 */
import * as v from 'valibot'
import { agentIdSchema, clientIdSchema, type Caller } from '@src/shared/agent-api/caller'
import { defineOperation } from '@src/shared/agent-api/define-operation'
import { absolutePath } from '@src/shared/brands'

export const echo = defineOperation({
  id: 'demo.echo',
  useCase: 'test-the-gate',
  access: 'view',
  effect: 'read',
  needsApp: true,
  input: v.object({ text: v.string(), times: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1))) }),
  output: v.object({ said: v.string() }),
  reasons: {},
  description: 'Echoes the text.'
})

export const peek = defineOperation({
  id: 'demo.peek',
  useCase: 'test-the-gate',
  access: 'see',
  effect: 'navigate',
  needsApp: false,
  input: v.object({ window: v.optional(v.string()) }),
  output: v.object({ width: v.number() }),
  reasons: { 'no-window': 'absent' },
  description: 'Looks at a window.'
})

export const EXAMPLE_OPERATIONS = [echo, peek] as const

export const U = absolutePath('/u')
export const agentId = v.parse(agentIdSchema, 'minimap')
export const clientId = v.parse(clientIdSchema, 'codex-1')
export const ownAgent: Caller = { kind: 'minimap-agent', agentId, environment: U }
export const codex: Caller = { kind: 'external', client: clientId, connection: 'mcp', environment: U }
