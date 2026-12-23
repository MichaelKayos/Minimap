import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import {
  agentIdSchema,
  clientIdSchema,
  holderFromKey,
  holderKey,
  holderKeySchema,
  holderOf,
  type AgentId,
  type ClientId
} from '@src/shared/agent-api/caller'
import { absolutePath } from '@src/shared/brands'

const agentId: AgentId = v.parse(agentIdSchema, 'reviewer')
const clientId: ClientId = v.parse(clientIdSchema, 'c_7f3A-x')

describe('Aufrufer und Halter eines Zugriffs', () => {
  it('ein eigener Agent hält über seine agentId, gleich in welcher Session', () => {
    const environment = absolutePath('/u')
    expect(holderOf({ kind: 'minimap-agent', agentId, environment })).toEqual({ kind: 'agent', agentId })
    expect(holderKey(holderOf({ kind: 'minimap-agent', agentId, environment }))).toBe('agent:reviewer')
  })

  it('ein fremder Client hält über die Kennung seines Tokens, nicht über seinen Namen', () => {
    const holder = holderOf({ kind: 'external', client: clientId, connection: 'cli', environment: absolutePath('/u') })
    expect(holderKey(holder)).toBe('client:c_7f3A-x')
  })

  it('ein Schlüssel geht hin und zurück', () => {
    expect(holderFromKey('agent:reviewer')).toEqual({ kind: 'agent', agentId })
    expect(holderFromKey('client:c_7f3A-x')).toEqual({ kind: 'client', clientId })
  })

  it.each(['', 'agent:', 'agent:Reviewer', 'client:a b', 'human:owner', 'reviewer'])('%j ist kein Schlüssel', (key) => {
    expect(holderFromKey(key)).toBeUndefined()
    expect(v.is(holderKeySchema, key)).toBe(false)
  })
})
