import { describe, expect, expectTypeOf, it } from 'vitest'
import * as v from 'valibot'
import {
  AGENT_PROVIDER_IDS,
  DEFAULT_PROVIDER_ID,
  agentProviderIdSchema,
  capabilityProfileSchema,
  providerCheckEntrySchema,
  providersCheckStatusSchema,
  resolveProviderId,
  turnDecisionSchema,
  turnEventSchema,
  turnInputSchema,
  type AgentProviderId,
  type CapabilityProfile,
  type ProvidersCheckStatus,
  type TurnDecision,
  type TurnFailureReason
} from '@src/shared/agent-provider'
import type { SessionServerCommand } from '@src/shared/agent-api/session-server'
import type { StudioServerCommand } from '@src/shared/studio/studio-tool'

const input = {
  cwd: '/repo',
  threadId: 'thread',
  agentId: 'agent',
  runId: 'run',
  deliveryId: 'delivery',
  session: { kind: 'resume', id: '0b2bcfa8-161a-4896-ae95-df56a14b722f' },
  prompt: 'Antworte.',
  deadline: 30_000
}

describe('Schemas für Agent-Turns', () => {
  it.each(['read-only', 'workspace', 'full'] satisfies CapabilityProfile[])('kennt das Rechteprofil %s', (profile) => {
    expect(v.parse(capabilityProfileSchema, profile)).toBe(profile)
    expect(v.safeParse(turnInputSchema, { ...input, capabilityProfile: profile }).success).toBe(true)
  })

  it('verwirft unbekannte Rechteprofile und relative Arbeitsordner', () => {
    expect(v.safeParse(turnInputSchema, { ...input, capabilityProfile: 'unbekannt' }).success).toBe(false)
    expect(v.safeParse(turnInputSchema, { ...input, cwd: '../repo', capabilityProfile: 'edit' }).success).toBe(false)
  })

  it('nimmt den Befehl des Servers `minimap` nur ohne `env` an, und der Typ sagt dasselbe', () => {
    const server = { command: '/opt/minimap', args: ['--minimap-mcp-server=minimap'] }
    const turn = (command: object) =>
      v.safeParse(turnInputSchema, {
        ...input,
        capabilityProfile: 'read-only',
        agentApi: { server: command, variables: {} }
      }).success
    expect(turn(server)).toBe(true)
    expect(turn({ ...server, env: {} })).toBe(false)
    expectTypeOf(server).toExtend<SessionServerCommand>()
    expectTypeOf<StudioServerCommand>().not.toExtend<SessionServerCommand>()
  })

  it.each([
    { kind: 'reply', body: 'Hallo' },
    { kind: 'delegate', body: 'Hallo', target: 'agent' },
    { kind: 'request_human', body: 'Hallo?' },
    { kind: 'no_reply' }
  ] satisfies TurnDecision[])('prüft strukturierte Entscheidungen vom Typ $kind', (decision) => {
    expect(v.parse(turnDecisionSchema, decision)).toEqual(decision)
    expect(v.parse(turnEventSchema, { kind: 'result', decision })).toEqual({ kind: 'result', decision })
  })

  it('verwirft leere Antworten, Weitergaben ohne Ziel und unbekannte Fehlergründe', () => {
    const reason: TurnFailureReason = 'rate-limited'
    expect(v.parse(turnEventSchema, { kind: 'failure', reason })).toEqual({ kind: 'failure', reason })
    expect(v.safeParse(turnDecisionSchema, { kind: 'reply', body: '  ' }).success).toBe(false)
    expect(v.safeParse(turnDecisionSchema, { kind: 'delegate', body: 'Hallo' }).success).toBe(false)
    expect(v.safeParse(turnEventSchema, { kind: 'failure', reason: 'text' }).success).toBe(false)
  })
})

describe('Provider-ID, Gemini-Modi und Multi-Provider-Status', () => {
  it('kennt claude und gemini als Provider-IDs mit claude als Standard', () => {
    expect(AGENT_PROVIDER_IDS).toEqual(['claude', 'gemini'])
    expect(DEFAULT_PROVIDER_ID).toBe('claude')
    for (const id of AGENT_PROVIDER_IDS satisfies readonly AgentProviderId[]) {
      expect(v.parse(agentProviderIdSchema, id)).toBe(id)
    }
    expect(v.safeParse(agentProviderIdSchema, 'codex').success).toBe(false)
  })

  it('resolveProviderId fällt bei fehlendem oder ungültigem Wert sauber auf claude zurück', () => {
    expect(resolveProviderId('gemini')).toBe('gemini')
    expect(resolveProviderId('claude')).toBe('claude')
    expect(resolveProviderId(undefined)).toBe('claude')
    expect(resolveProviderId(null)).toBe('claude')
    expect(resolveProviderId('unbekannt')).toBe('claude')
    expect(resolveProviderId(42)).toBe('claude')
  })

  it('validiert ProviderCheckEntry und ProvidersCheckStatus', () => {
    const entry = { id: 'gemini' as const, state: 'ready' as const, version: '1.5.30' }
    expect(v.parse(providerCheckEntrySchema, entry)).toEqual(entry)

    const status: ProvidersCheckStatus = {
      state: 'ok',
      providers: [
        { id: 'claude', state: 'unavailable', detail: 'nicht gefunden' },
        { id: 'gemini', state: 'ready' }
      ],
      anyReady: true
    }
    expect(v.parse(providersCheckStatusSchema, status)).toEqual(status)
    expect(v.safeParse(providersCheckStatusSchema, { state: 'failed', providers: [], anyReady: false }).success).toBe(
      false
    )
  })
})
