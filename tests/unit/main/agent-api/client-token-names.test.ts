/** Der Name eines Halters für das Fenster des Zugriffs (agenten-zugriff/15, 17): Clients heißen wie ihr Token. */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { clientNameOf, holderId, holderNameOf } from '@src/main/agent-api'
import { agentIdSchema, clientIdSchema } from '@src/shared/agent-api/caller'

const one = v.parse(clientIdSchema, 'client-1')
const two = v.parse(clientIdSchema, 'client-2')
const gone = v.parse(clientIdSchema, 'client-9')

describe('Namen der Clients', () => {
  it('nimmt den Namen des Tokens; zwei gleichen Namens bleiben über die Kennung getrennt', () => {
    const entries = [
      { clientId: one, name: 'Codex' },
      { clientId: two, name: 'Codex' }
    ]
    expect(clientNameOf(entries, two)).toBe('Codex')
    expect(clientNameOf(entries, gone)).toBeUndefined()
  })

  it('liest die Liste bei jedem Aufruf; Agenten und widerrufene Clients bekommen die Kennung', () => {
    let entries = [{ clientId: one, name: 'Codex' }]
    const nameOf = holderNameOf(() => entries, holderId)
    expect(nameOf({ kind: 'client', clientId: one })).toBe('Codex')
    expect(nameOf({ kind: 'client', clientId: gone })).toBe('client-9')
    expect(nameOf({ kind: 'agent', agentId: v.parse(agentIdSchema, 'reviewer') })).toBe('reviewer')
    entries = []
    expect(nameOf({ kind: 'client', clientId: one })).toBe('client-1')
  })
})
