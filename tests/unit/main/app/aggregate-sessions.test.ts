import { jsonDirectBindings } from '@src/main/adapters/app-data/direct-bindings'
import { describe, expect, it, vi } from 'vitest'
import { absolutePath, type SessionId } from '@src/shared/brands'
import type { AgentProvider, AgentSessions, TerminalCommand } from '@src/main/ports/agent-provider'
import type { LocatedSession, TranscriptIndex } from '@src/main/ports/agent-session-data'
import { fakeClaudeData } from '@tests/fakes/claude-data'
import { targets } from '@src/shared/provider-settings'
import type { NativeReply } from '@src/main/ports/native-agent-provider'
import { messages } from '@src/shared/i18n/current'
import type { ProviderInstance } from '@src/main/ports/provider-instance'
import { memoryAppData } from '@tests/fakes/app-data'
import { createProviderRegistry, createSessionOwnership } from '@src/main/providers'
import { aggregateSessionProviders, composeSessionParts } from '@src/main/app/aggregate-sessions'
import { sid } from '@tests/fakes/session-id'

function fakeIndex(
  entries: Partial<Record<SessionId, { history?: string[]; model?: string; mtime?: number }>>
): TranscriptIndex {
  return {
    canReadSingle: async (id) => id in entries,
    summaryOf: async (id) => (entries[id]?.model ? { model: entries[id]!.model } : {}),
    modifiedAt: (id) => entries[id]?.mtime,
    subagentsOf: async () => undefined,
    startedSessionsOf: async () => [],
    launchedFrom: async () => undefined,
    clearedFrom: async () => undefined,
    neighboursOf: () => [],
    historyOf: async (id) => {
      const texts = entries[id]?.history
      if (!texts) return { reason: 'missing' }
      return { value: texts.map((text) => ({ kind: 'message' as const, role: 'user' as const, text })) }
    },
    jobOf: async () => undefined,
    close: vi.fn()
  }
}

function fakeSessions(opts: {
  listed: LocatedSession[]
  agents?: { sessionId: SessionId; status?: string; kind?: string }[]
  index: TranscriptIndex
}): AgentSessions {
  return {
    listAgents: async () => ({ ok: true, value: opts.agents ?? [] }),
    startInBackground: async () => ({ ok: false, failure: { kind: 'cli-failed', message: 'unused' } }),
    resumeInBackground: async () => ({ ok: false, failure: { kind: 'cli-failed', message: 'unused' } }),
    attach: () => ({ ok: false, failure: { kind: 'cli-failed', message: 'unused' } }),
    stop: async () => ({ ok: false, failure: { kind: 'cli-failed', message: 'unused' } }),
    remove: async () => ({ ok: false, failure: { kind: 'cli-failed', message: 'unused' } }),
    listSessions: async () => ({ ok: true, value: opts.listed }),
    historyOf: async (index, ...args) => ({ ok: true, value: await index.historyOf(...args) }),
    probes: {
      probeList: async () => ({ stdout: '', stderr: '', exitCode: 0 }),
      probeAttach: async () => ({ stdout: '', stderr: '', exitCode: 0 }),
      version: async () => '1.0.0'
    },
    metadata: {
      getSessionInfo: async (id) => opts.listed.find((s) => s.sessionId === id),
      renameSession: async () => undefined,
      archiveSession: async () => undefined,
      watchTranscripts: async () => opts.index,
      watchJobs: async () => ({ close: () => {} }),
      watchDesktopArchive: async () => ({ isArchived: () => false, close: () => {} }),
      readHostApp: async () => undefined,
      startedSessionId: async () => undefined,
      liveJobAttachId: async () => undefined
    }
  }
}

describe('aggregateSessionProviders', () => {
  it('führt Claude- und Gemini-Sessions, aktive Agents und Transkript-Verläufe parallel zusammen', async () => {
    const claudeId = sid('claude-1')
    const geminiId = sid('gemini-1')
    const cwd = absolutePath('/repo')

    const primaryIndex = fakeIndex({
      [claudeId]: { history: ['Hallo Claude'], model: 'claude-sonnet-5-5', mtime: 100 }
    })
    const geminiIndex = fakeIndex({
      [geminiId]: { history: ['Hallo Gemini'], model: 'gemini-4-neon-high', mtime: 200 }
    })

    const primary = fakeSessions({
      listed: [{ sessionId: claudeId, providerId: 'claude', cwd, summary: 'Claude', lastModified: 100 }],
      agents: [{ sessionId: claudeId, kind: 'background', status: 'busy' }],
      index: primaryIndex
    })
    const gemini: AgentProvider = {
      id: 'gemini',
      authStatus: async () => 'signed-in',
      sessions: fakeSessions({
        listed: [{ sessionId: geminiId, providerId: 'gemini', cwd, summary: 'Gemini', lastModified: 200 }],
        agents: [{ sessionId: geminiId, kind: 'interactive', status: 'waiting' }],
        index: geminiIndex
      })
    }

    const merged = aggregateSessionProviders(primary, [gemini])

    const listed = await merged.listSessions()
    expect(listed.ok).toBe(true)
    if (listed.ok)
      expect(listed.value.map((s) => [s.sessionId, s.providerId])).toEqual([
        [geminiId, 'gemini'],
        [claudeId, 'claude']
      ])

    const agents = await merged.listAgents()
    expect(agents.ok).toBe(true)
    if (agents.ok) expect(agents.value.map((a) => a.sessionId)).toEqual([claudeId, geminiId])

    expect((await merged.metadata.getSessionInfo(geminiId))?.providerId).toBe('gemini')

    const watched = await merged.metadata.watchTranscripts(() => {})
    expect(await watched.canReadSingle(geminiId)).toBe(true)
    expect(await watched.summaryOf(geminiId)).toEqual({ model: 'gemini-4-neon-high' })
    expect(watched.modifiedAt(geminiId)).toBe(200)
    expect(await watched.historyOf(geminiId)).toEqual({
      value: [{ kind: 'message', role: 'user', text: 'Hallo Gemini' }]
    })
    expect(await watched.historyOf(claudeId)).toEqual({
      value: [{ kind: 'message', role: 'user', text: 'Hallo Claude' }]
    })

    watched.close()
    expect(primaryIndex.close).toHaveBeenCalledOnce()
    expect(geminiIndex.close).toHaveBeenCalledOnce()
  })

  it('liefert Gemini-Sessions und -Agents auch dann, wenn der primäre Anbieter scheitert (not-installed)', async () => {
    const geminiId = sid('gemini-only-1')
    const cwd = absolutePath('/repo')
    const primaryIndex = fakeIndex({})
    const geminiIndex = fakeIndex({ [geminiId]: { history: ['Hallo'], model: 'gemini-4-neon-high', mtime: 300 } })

    const primary: AgentSessions = {
      ...fakeSessions({ listed: [], index: primaryIndex }),
      listAgents: async () => ({ ok: false, failure: { kind: 'not-started', message: 'claude missing' } }),
      listSessions: async () => ({ ok: false, failure: { kind: 'not-started', message: 'claude missing' } })
    }
    const gemini: AgentProvider = {
      id: 'gemini',
      authStatus: async () => 'signed-in',
      sessions: fakeSessions({
        listed: [{ sessionId: geminiId, providerId: 'gemini', cwd, summary: 'Gemini', lastModified: 300 }],
        agents: [{ sessionId: geminiId, kind: 'interactive', status: 'busy' }],
        index: geminiIndex
      })
    }

    const merged = aggregateSessionProviders(primary, [gemini])
    const listed = await merged.listSessions()
    expect(listed.ok).toBe(true)
    if (listed.ok) expect(listed.value.map((s) => s.sessionId)).toEqual([geminiId])

    const agents = await merged.listAgents()
    expect(agents.ok).toBe(true)
    if (agents.ok) expect(agents.value.map((a) => a.sessionId)).toEqual([geminiId])
  })

  it('sagt auch bei den übrigen Anbietern, dass ein Verlauf verweigert oder unlesbar ist', async () => {
    const geminiId = sid('gemini-denied')
    const primaryIndex = fakeIndex({})
    const geminiIndex: TranscriptIndex = {
      ...fakeIndex({ [geminiId]: { history: ['Geheim'] } }),
      historyOf: async (_id, authorize) => {
        if (!(await authorize?.())) return { reason: 'denied' }
        throw new Error('EACCES')
      }
    }
    const primary = fakeSessions({ listed: [], index: primaryIndex })
    const gemini: AgentProvider = {
      id: 'gemini',
      authStatus: async () => 'signed-in',
      sessions: fakeSessions({ listed: [], index: geminiIndex })
    }

    const merged = aggregateSessionProviders(primary, [gemini])
    const watched = await merged.metadata.watchTranscripts(() => {})
    expect(await watched.historyOf(geminiId, async () => false)).toEqual({ reason: 'denied' })
    expect(await watched.historyOf(geminiId, async () => true)).toEqual({ reason: 'unreadable' })
  })
})

it('verwendet dasselbe registrierte Modul für Start, Verlauf und Fortsetzung', async () => {
  const root = absolutePath('/work')
  const local = sid('local')
  const conversation = sid('remote')
  const primary = {
    id: 'claude',
    authStatus: async () => 'signed-in' as const,
    sessions: fakeSessions({ listed: [], index: fakeIndex({}) })
  }
  const catalogue = fakeSessions({
    listed: [{ sessionId: conversation, cwd: root, summary: 'Titel', providerId: 'gemini', lastModified: 1 }],
    agents: [{ sessionId: conversation }],
    index: fakeIndex({ [conversation]: { history: ['Text'] } })
  })
  let active = true
  const registry = createProviderRegistry(() => active)
  const command = { file: 'agy', args: [], env: {}, startMarker: null }
  const launch = vi.fn<() => Promise<NativeReply<TerminalCommand>>>(async () => ({ value: command }))
  const resumeCommand = vi.fn(async () => ({ ok: true as const, value: command }))
  const provider: ProviderInstance = {
    instanceId: 'gemini',
    turns: {
      async *startTurn() {
        yield { kind: 'failure', reason: 'failed' }
      }
    },
    catalogue,
    authStatus: primary.authStatus,
    terminal: {
      strategy: 'direct',
      launch,
      sessions: { resumeCommand },
      availability: async () => ({ value: { models: [{ id: 'live', efforts: [], defaultEffort: null }] } })
    }
  }
  expect(registry.register(provider)).toEqual({ value: true })
  expect(registry.register(provider)).toEqual({ reason: 'duplicate-instance' })
  expect(registry.targets()).toEqual([targets.gemini])
  expect(registry.agent('gemini')?.turns).toBe(provider.turns)
  expect(await registry.offer({ ...targets.gemini, kind: 'terminal', options: { model: 'unknown' } })).toEqual({
    reason: 'invalid-options'
  })
  const { appData } = memoryAppData()
  const open = () =>
    composeSessionParts(primary, registry, fakeClaudeData().data, jsonDirectBindings(appData), createSessionOwnership())
  const first = open()
  const direct = first.directTerminalFor('gemini')!
  expect((await direct.startCommand({ folder: '', model: 'other' }, root)).ok).toBe(false)
  expect((await direct.startCommand({ folder: '', model: 'live' }, root)).ok).toBe(true)
  expect(launch).toHaveBeenCalledOnce()
  // Ein Grund des Startdiensts behält sein Wort (cli-aufrufe/53); jeder andere bleibt die fehlende Freigabe.
  for (const [reason, kind, message] of [
    ['flag-unknown', 'flag-unknown', 'Flag unbekannt'],
    ['flag-locked', 'flag-locked', 'Flag gesperrt'],
    ['program-incompatible', 'program-incompatible', 'Programm unpassend'],
    ['not-installed', 'not-started', 'Programm fehlt'],
    ['too-large', 'too-large', messages().failures.newSession.promptTooLong],
    ['unavailable', 'not-started', messages().failures.common.launchDenied]
  ] as const) {
    launch.mockResolvedValueOnce({ reason })
    expect(await direct.startCommand({ folder: '' }, root)).toEqual({ ok: false, failure: { kind, message } })
  }
  expect(direct.bind!(local, conversation)).toBe(true)
  const next = open()
  expect(await next.data.listSessions()).toMatchObject([{ sessionId: local }])
  expect(await next.cli.listAgents()).toMatchObject([{ sessionId: local }])
  const index = await next.data.watchTranscripts(() => {})
  expect(await index.historyOf(local)).toMatchObject({ value: [{ text: 'Text' }] })
  index.close()
  expect(await next.directTerminalOf(conversation)).toBeNull()
  await (await next.directTerminalOf(local))!.resumeCommand(local, root)
  expect(resumeCommand).toHaveBeenCalledWith(conversation, root, undefined)
  active = false
  expect(await next.directTerminalOf(local)).toBeNull()
  expect(next.directTerminalFor('gemini')).toBeUndefined()
})
