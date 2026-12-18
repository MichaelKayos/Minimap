import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as v from 'valibot'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { inboxJournal } from '@src/main/adapters/app-data/inbox-journal'
import { DeliveryEngine } from '@src/main/agent-inbox/delivery-engine'
import { loadDeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import type { DeliveryRuntime } from '@src/main/agent-inbox/delivery-turn'
import { agentProfileSchema, type AgentProfile } from '@src/shared/agent-profiles/model'
import { profileWriteSchema } from '@src/shared/agent-inbox/profile-edit'
import { inboxProtocolV2 } from '@src/shared/agent-inbox/protocol'
import type { TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import { deliveryProgress, message, noReply, snapshot, uid } from './delivery-fixture'

const root = absolutePath(join(tmpdir(), 'minimap-gemini-inbox'))

function geminiProfile(overrides: Partial<AgentProfile> = {}): AgentProfile {
  return {
    id: 'reviewer',
    name: 'Reviewer',
    description: '',
    provider: 'gemini',
    model: 'gemini-4-neon-high',
    effort: 'high',
    activation: 'addressed',
    allowedTargets: ['human:owner'],
    capabilityProfile: 'read-only',
    maxConcurrentRuns: 1,
    body: 'Prüfe kurz.',
    ...overrides
  }
}

describe('Agent-Inbox mit Gemini-Anbieter', () => {
  let dir: string
  const engines: DeliveryEngine[] = []

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'minimap-gemini-zusteller-'))
  })

  afterEach(async () => {
    await Promise.all(engines.splice(0).map((engine) => engine.close()))
    await rm(dir, { recursive: true, force: true })
  })

  it('akzeptiert provider gemini und Gemini-Modell-IDs in Modell, Protokoll und Profil-Bearbeitung', () => {
    const parsedModel = v.safeParse(agentProfileSchema, geminiProfile())
    expect(parsedModel.success).toBe(true)

    const parsedProtocol = v.safeParse(inboxProtocolV2.profile, {
      schema_version: 2,
      id: 'reviewer',
      name: 'Reviewer',
      provider: 'gemini',
      model: 'gemini-4-neon-high',
      effort: 'high',
      activation: 'addressed',
      allowed_targets: ['human:owner'],
      capability_profile: 'read-only'
    })
    expect(parsedProtocol.success).toBe(true)

    const parsedEdit = v.safeParse(profileWriteSchema, {
      kind: 'new',
      fields: {
        name: 'Reviewer',
        provider: 'gemini',
        description: '',
        body: 'Prüfe kurz.',
        model: 'gemini-4-neon-high',
        effort: 'high',
        activation: 'addressed',
        capabilityProfile: 'read-only',
        allowedTargets: ['human:owner']
      }
    })
    expect(parsedEdit.success).toBe(true)
  })

  it('löst den Turn-Provider je Profil über providerFor auf und übernimmt die eigene Gemini-Session-ID bei new-Turns', async () => {
    const journal = await loadDeliveryJournal(
      inboxJournal((...parts) => absolutePath(join(dir, ...parts))),
      root
    )
    if ('reason' in journal) throw new Error(journal.reason)

    const claudeCalls: TurnInput[] = []
    const geminiCalls: TurnInput[] = []
    const geminiAssignedId = sid(uid(777))

    const claudeAuth = vi.fn(async () => 'signed-out' as const)
    const geminiAuth = vi.fn(async () => 'signed-in' as const)

    const claudeProvider: DeliveryRuntime['provider'] = {
      authStatus: claudeAuth,
      turns: {
        async *startTurn(input) {
          claudeCalls.push(input)
          yield noReply
        }
      }
    }
    const geminiProvider: DeliveryRuntime['provider'] = {
      authStatus: geminiAuth,
      turns: {
        async *startTurn(input) {
          geminiCalls.push(input)
          const boundId = input.session.kind === 'new' ? geminiAssignedId : input.session.id
          yield { kind: 'started' }
          yield { kind: 'session-bound', sessionId: boundId }
          yield noReply
        }
      }
    }

    let next = 1_000
    const runtime: DeliveryRuntime = {
      now: () => 10_000,
      uuid: () => uid(next++),
      provider: claudeProvider,
      providerFor: (kind) => (kind === 'gemini' ? geminiProvider : kind === 'claude-code' ? claudeProvider : undefined)
    }

    const { publish } = deliveryProgress()
    const engine = new DeliveryEngine(root, journal, runtime, publish)
    engines.push(engine)
    await engine.initialize()
    engine.resume()

    const geminiSnapshot = (messages: ReturnType<typeof message>[]) => {
      const base = snapshot(messages)
      return {
        ...base,
        profiles: base.profiles.map((entry) =>
          entry.id === 'architekt'
            ? { ...entry, provider: 'gemini' as const, model: 'gemini-4-neon-high', effort: 'high' }
            : entry
        )
      }
    }

    await engine.observe(geminiSnapshot([message(1)]))
    await vi.waitFor(() => expect(engine.snapshot().deliveries[0]?.status).toBe('completed'))

    expect(geminiCalls).toHaveLength(1)
    expect(claudeCalls).toHaveLength(0)
    expect(geminiAuth).toHaveBeenCalled()
    expect(claudeAuth).not.toHaveBeenCalled()

    // Die vom Gemini-Provider erzeugte conversation_id wurde im Journal übernommen.
    const firstRow = [...journal.deliveries.values()][0]
    expect(firstRow?.sessionId).toBe(geminiAssignedId)
    expect(journal.sessionIds.has(geminiAssignedId)).toBe(true)

    // Zweite Nachricht im selben Thread setzt exakt diese Gemini-Session fort.
    await engine.observe(geminiSnapshot([message(1), message(2)]))
    await vi.waitFor(() => expect(engine.snapshot().deliveries[1]?.status).toBe('completed'))

    expect(geminiCalls).toHaveLength(2)
    expect(geminiCalls[1]?.session).toEqual({ kind: 'resume', id: geminiAssignedId })
  })

  it('aktualisiert authStatus im Snapshot, wenn Gemini von signed-out auf signed-in wechselt', async () => {
    const journal = await loadDeliveryJournal(
      inboxJournal((...parts) => absolutePath(join(dir, ...parts))),
      root
    )
    if ('reason' in journal) throw new Error(journal.reason)

    let geminiSignedIn = false
    const geminiProvider: DeliveryRuntime['provider'] = {
      authStatus: async () => (geminiSignedIn ? 'signed-in' : 'signed-out'),
      turns: {
        async *startTurn() {
          yield noReply
        }
      }
    }
    const claudeProvider: DeliveryRuntime['provider'] = {
      authStatus: async () => 'signed-out',
      turns: {
        async *startTurn() {
          yield noReply
        }
      }
    }
    let next = 2_000
    const runtime: DeliveryRuntime = {
      now: () => 20_000,
      uuid: () => uid(next++),
      provider: claudeProvider,
      providerFor: (kind) => (kind === 'gemini' ? geminiProvider : claudeProvider)
    }

    const { publish } = deliveryProgress()
    const engine = new DeliveryEngine(root, journal, runtime, publish)
    engines.push(engine)
    await engine.initialize()
    engine.resume()

    const geminiSnap = (messages: ReturnType<typeof message>[]) => {
      const base = snapshot(messages)
      return {
        ...base,
        profiles: base.profiles.map((entry) =>
          entry.id === 'architekt' ? { ...entry, provider: 'gemini' as const } : entry
        )
      }
    }

    await engine.observe(geminiSnap([message(1)]))
    await vi.waitFor(() => expect(engine.snapshot().authStatus).toBe('signed-out'))

    geminiSignedIn = true
    await engine.observe(geminiSnap([message(1), message(2)]))
    await vi.waitFor(() => expect(engine.snapshot().authStatus).toBe('signed-in'))
  })
})
