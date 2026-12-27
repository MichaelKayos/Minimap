import { describe, expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { claudeProvider } from '@src/main/adapters/claude-provider'
import { claudeCli } from '@src/main/adapters/claude-cli'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import type { AgentProvider } from '@src/main/ports/agent-provider'
import { providerAuthStatusSchema, turnEventSchema, type TurnEvent } from '@src/shared/agent-provider'
import { attachCall, attachIdFrom } from '@src/shared/claude/claude-cli'
import { absolutePath } from '@src/shared/brands'
import { fakeClaudeData } from '@tests/fakes/claude-data'
import { sid } from '@tests/fakes/session-id'
import { cliCallsOn } from '@tests/fakes/cli-calls'

const sessionId = sid('0b2bcfa8-161a-4896-ae95-df56a14b722f')
const attachId = attachIdFrom('0b2bcfa8')!

function claude(auth: unknown = { loggedIn: true, authMethod: 'claude.ai' }) {
  const runClaude = vi.fn(async (args: readonly string[]) => ({
    stdout:
      args[0] === 'auth'
        ? JSON.stringify(auth)
        : args[0] === 'agents'
          ? '[]'
          : args[0] === '--bg'
            ? 'backgrounded · 0b2bcfa8'
            : '',
    stderr: '',
    exitCode: 0
  }))
  const claudeTerminal = vi.fn((args: readonly string[]) => ({
    file: 'claude',
    args: [...args],
    env: {},
    startMarker: null
  }))
  const platform = { runClaude, claudeTerminal }
  const calls = cliCallsOn(platform)
  return {
    calls,
    provider: claudeProvider(calls, claudeCli(cliCallsOn(platform)), fakeClaudeData().data),
    runClaude,
    claudeTerminal
  }
}

function replacement(): AgentProvider {
  return {
    id: 'ersatz',
    authStatus: async () => 'signed-in',
    turns: {
      async *startTurn(input, signal) {
        if (signal.aborted) {
          yield { kind: 'failure', reason: 'canceled' }
          return
        }
        yield { kind: 'started' }
        yield { kind: 'session-bound', sessionId: input.session.id }
        yield { kind: 'result', decision: { kind: 'no_reply' } }
      }
    }
  }
}

describe.each([
  { name: 'Claude', make: () => claude().provider, sessions: true, turns: false },
  { name: 'Ersatz', make: replacement, sessions: false, turns: true }
])('Provider-Vertrag ($name)', ({ make, sessions, turns }) => {
  it('meldet nur angebotene Fähigkeiten und einen geprüften Anmeldezustand', async () => {
    const provider = make()
    expect(Boolean(provider.sessions)).toBe(sessions)
    expect(Boolean(provider.turns)).toBe(turns)
    expect(v.safeParse(providerAuthStatusSchema, await provider.authStatus()).success).toBe(true)
  })

  it('liefert für die angebotene Fähigkeit Daten mit eindeutigem Abschluss', async () => {
    const provider = make()
    if (provider.sessions) {
      expect(await provider.sessions.listSessions()).toEqual({ ok: true, value: [] })
    }
    if (provider.turns) {
      const events: TurnEvent[] = []
      const turn = provider.turns.startTurn(
        {
          cwd: absolutePath('/repo'),
          threadId: 'thread',
          agentId: 'agent',
          deliveryId: 'delivery',
          runId: 'run',
          session: { kind: 'new', id: sessionId },
          prompt: 'Antworte.',
          capabilityProfile: 'read-only',
          deadline: 30_000
        },
        new AbortController().signal
      )
      for await (const event of turn) events.push(event)
      expect(events.every((event) => v.safeParse(turnEventSchema, event).success)).toBe(true)
      expect(events.filter((event) => event.kind === 'result' || event.kind === 'failure')).toEqual([
        { kind: 'result', decision: { kind: 'no_reply' } }
      ])
    }
  })
})

describe('Agent-Provider für Claude-Sessions', () => {
  it('verwendet CLI-Aufrufe, das Terminal und den bisherigen Transkriptindex', async () => {
    const { calls, provider, runClaude, claudeTerminal } = claude()
    const sessions = provider.sessions
    expect(await sessions.listAgents({ includeStopped: true })).toEqual({ ok: true, value: [] })
    expect(await sessions.startInBackground({ folder: '' }, '/repo')).toMatchObject({ ok: true, value: { attachId } })
    expect(await sessions.resumeInBackground(sessionId, '/repo')).toMatchObject({
      ok: true,
      value: { attachId, copy: false }
    })
    expect(await sessions.stop(attachId)).toMatchObject({ ok: true, value: { exitCode: 0 } })
    expect(await sessions.remove(attachId)).toMatchObject({ ok: true, value: { exitCode: 0 } })
    expect(runClaude.mock.calls.map(([args]) => args)).toEqual([
      ['agents', '--json', '--all'],
      ['--bg'],
      ['--bg', '--resume', sessionId],
      ['stop', attachId],
      ['rm', attachId]
    ])
    const prepared = await calls.prepare('claude.terminal', attachCall(attachId))
    if ('reason' in prepared) throw new Error(prepared.reason)
    expect(sessions.attach(prepared)).toMatchObject({ ok: true, value: { file: 'claude' } })
    expect(claudeTerminal).toHaveBeenCalledExactlyOnceWith(['attach', attachId])
    const historyOf = vi.fn(async () => ({
      value: [{ kind: 'message' as const, role: 'user' as const, text: 'Hallo' }]
    }))
    expect(await sessions.historyOf({ historyOf }, sessionId)).toEqual({
      ok: true,
      value: { value: [{ kind: 'message', role: 'user', text: 'Hallo' }] }
    })
    expect(historyOf).toHaveBeenCalledExactlyOnceWith(sessionId)
  })

  it.each([
    [{ loggedIn: true, authMethod: 'claude.ai' }, 'signed-in'],
    [{ loggedIn: false, authMethod: 'none' }, 'signed-out'],
    [{ loggedIn: true, authMethod: 'api_key' }, 'signed-in'],
    [{ loggedIn: true, authMethod: 'claude.ai', apiProvider: 'external' }, 'signed-in'],
    [{ loggedIn: 'true' }, 'unknown']
  ])('wertet die Anmeldung über den Status der CLI aus (%j)', async (auth, expected) => {
    const { provider, runClaude } = claude(auth)
    expect(await provider.authStatus()).toBe(expected)
    expect(runClaude).toHaveBeenCalledExactlyOnceWith(['auth', 'status', '--json'])
  })

  it('meldet den bereinigten Anmeldestatus und nutzt bei Verweigerung keinen anderen Startweg', async () => {
    const { runClaude, claudeTerminal } = claude()
    const printClaude = vi.fn<NonNullable<ClaudeProcess['printClaude']>>(async (_args, _options, output) => {
      output(JSON.stringify({ loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty' }))
      return { exitCode: 0, stderr: '' }
    })
    const platform = { runClaude, claudeTerminal, printClaude }
    const available = vi.fn(async () => true)
    const provider = claudeProvider(cliCallsOn(platform), claudeCli(cliCallsOn(platform)), fakeClaudeData().data, {
      available,
      permissions: async () => ({})
    })
    expect(await provider.authStatus()).toBe('signed-in')
    printClaude.mockImplementationOnce(async (_args, _options, output) => {
      output(JSON.stringify({ loggedIn: true, authMethod: 'claude.ai' }).padEnd(16384))
      output('x')
      return { exitCode: 0, stderr: '' }
    })
    expect(await provider.authStatus()).toBe('unknown')
    printClaude.mockResolvedValueOnce({ reason: 'not-installed' })
    expect(await provider.authStatus()).toBe('unavailable')
    printClaude.mockResolvedValueOnce({ reason: 'timeout' })
    expect(await provider.authStatus()).toBe('unknown')
    available.mockResolvedValueOnce(false)
    expect(await provider.authStatus()).toBe('unavailable')
    expect(printClaude).toHaveBeenCalledTimes(4)
    expect(runClaude).not.toHaveBeenCalled()
  })

  it('liefert Ergebnisse, wenn der Prozess oder das Transkript nicht erreichbar ist', async () => {
    const { provider, runClaude } = claude()
    runClaude.mockRejectedValue(new Error('Datei fehlt'))
    expect(await provider.authStatus()).toBe('unavailable')
    expect(await provider.sessions.listAgents()).toEqual({
      ok: false,
      failure: { kind: 'unexpected', message: 'Datei fehlt' }
    })
    expect(
      await provider.sessions.historyOf(
        {
          historyOf: async () => {
            throw new Error('Transkript fehlt')
          }
        },
        sessionId
      )
    ).toMatchObject({ ok: false, failure: { kind: 'unexpected' } })
  })

  it('gibt dem Turn die Prompttexte des Zusammenbaus weiter (cli-aufrufe/17)', async () => {
    const stdin: string[] = []
    const printClaude = vi.fn<NonNullable<ClaudeProcess['printClaude']>>(async (args, options, output) => {
      if (args.includes('auth')) output(JSON.stringify({ loggedIn: true, authMethod: 'claude.ai' }))
      else stdin.push(options.stdin)
      return { exitCode: 0, stderr: '' }
    })
    const platform = { runClaude: vi.fn(), claudeTerminal: vi.fn(), printClaude }
    const settings = { available: async () => true, permissions: async () => ({}) }
    const promptText = vi.fn(() => 'Entscheidung')
    const provider = claudeProvider(
      cliCallsOn(platform),
      claudeCli(cliCallsOn(platform)),
      fakeClaudeData().data,
      settings,
      promptText
    )
    const input = {
      cwd: absolutePath('/projekt'),
      threadId: 't',
      agentId: 'a',
      deliveryId: 'd',
      runId: 'r',
      session: { kind: 'new' as const, id: sessionId },
      prompt: 'Auftrag',
      capabilityProfile: 'read-only' as const,
      deadline: Date.now() + 60_000
    }
    for await (const _ of provider.turns!.startTurn(input, new AbortController().signal));
    expect(promptText).toHaveBeenCalledWith('turn.decision')
    expect(stdin).toEqual(['Entscheidung\n\nAuftrag'])
  })
})
