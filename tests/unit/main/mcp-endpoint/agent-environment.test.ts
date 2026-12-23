/**
 * Die Variablen des MCP-Endpunkts auch für Agenten ohne Terminal (mcp-server/03, Q9): `claude -p`-Turns und
 * Hintergrund-Sessions über die Plattform, Gemini CLI über seine Turns. Argumente bleiben unberührt (Q6).
 */
import { describe, expect, it, vi } from 'vitest'
import { withAgentEnvironment } from '@src/main/mcp-endpoint'
import { geminiTurns, type GeminiPrintOptions } from '@src/main/adapters/gemini-provider/turns'
import type { ClaudePrintOptions, ClaudeProcess } from '@src/main/ports/claude-cli'
import type { TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import { createCliCalls } from '@src/main/cli-calls'

const variables = () => ({ MINIMAP_MCP_TOKEN: 'mm_neu', MINIMAP_MCP_PORT: '47615' })

function recordingPlatform() {
  const runs: unknown[] = []
  const prints: ClaudePrintOptions[] = []
  const platform: Pick<ClaudeProcess, 'runClaude' | 'printClaude'> & { id: string; claudeDir: () => string } = {
    id: 'linux',
    async runClaude(args, options) {
      runs.push({ args, options })
      return { exitCode: 0, stdout: '', stderr: '' }
    },
    async printClaude(_args, options) {
      prints.push(options)
      return { exitCode: 0, stderr: '' }
    },
    claudeDir: () => '/home/a/.claude'
  }
  return { platform, runs, prints }
}

describe('Variablen des Endpunkts für Agenten ohne Terminal', () => {
  it('runClaude: legt Token und Port über die Variablen des Aufrufs, Argumente und Ordner bleiben', async () => {
    const { platform, runs } = recordingPlatform()
    const wrapped = withAgentEnvironment(platform, variables)
    await wrapped.runClaude(['--bg', '--mcp-config', '/tmp/a.json', '--strict-mcp-config'], {
      cwd: '/work',
      env: { MINIMAP_WORKTREE: 'w', MINIMAP_MCP_TOKEN: 'alt' }
    })
    await wrapped.runClaude(['--version'])
    expect(runs).toEqual([
      {
        args: ['--bg', '--mcp-config', '/tmp/a.json', '--strict-mcp-config'],
        options: {
          cwd: '/work',
          env: { MINIMAP_WORKTREE: 'w', MINIMAP_MCP_TOKEN: 'mm_neu', MINIMAP_MCP_PORT: '47615' }
        }
      },
      { args: ['--version'], options: { env: variables() } }
    ])
  })

  it('printClaude: fragt die Werte bei jedem Turn neu, der Rest der Optionen bleibt', async () => {
    const { platform, prints } = recordingPlatform()
    let token = 'mm_eins'
    const wrapped = withAgentEnvironment(platform, () => ({ MINIMAP_MCP_TOKEN: token }))
    const signal = new AbortController().signal
    await wrapped.printClaude!(['-p'], { stdin: 'x', deadline: 1, signal, inboxTurn: 't' }, vi.fn())
    token = 'mm_zwei'
    await wrapped.printClaude!(['-p'], { stdin: 'x', deadline: 1, signal }, vi.fn())
    expect(prints.map((options) => [options.env, options.inboxTurn, options.stdin])).toEqual([
      [{ MINIMAP_MCP_TOKEN: 'mm_eins' }, 't', 'x'],
      [{ MINIMAP_MCP_TOKEN: 'mm_zwei' }, undefined, 'x']
    ])
  })

  it('reicht alles andere unverändert durch; ohne printClaude bleibt es ohne', () => {
    const { platform } = recordingPlatform()
    const wrapped = withAgentEnvironment(platform, variables)
    expect(wrapped.id).toBe('linux')
    expect(wrapped.claudeDir).toBe(platform.claudeDir)
    const { printClaude: _unused, ...withoutPrint } = platform
    expect('printClaude' in withAgentEnvironment(withoutPrint, variables)).toBe(false)
  })

  it('Gemini CLI: jeder Turn bekommt die Variablen, bei jedem Turn neu gefragt', async () => {
    const seen: GeminiPrintOptions['env'][] = []
    let token = 'mm_eins'
    const turns = geminiTurns({
      launch: createCliCalls,
      findBinary: async () => '/usr/bin/agy',
      authStatus: async () => 'signed-in',
      environment: () => ({ MINIMAP_MCP_TOKEN: token }),
      print: async (_binary, _args, options) => {
        seen.push(options.env)
        return { reason: 'failed' }
      }
    })
    const input: TurnInput = {
      cwd: absolutePath('/work'),
      threadId: 'thread-1',
      agentId: 'reviewer',
      deliveryId: 'delivery-1',
      runId: 'run-1',
      session: { kind: 'new', id: sid('11111111-1111-4111-8111-111111111111') },
      prompt: 'Prüfe.',
      capabilityProfile: 'read-only',
      deadline: Date.now() + 60_000
    }
    for (const next of ['mm_zwei', 'mm_drei']) {
      for await (const _event of turns.startTurn(input, new AbortController().signal)) void _event
      token = next
    }
    expect(seen).toEqual([{ MINIMAP_MCP_TOKEN: 'mm_eins' }, { MINIMAP_MCP_TOKEN: 'mm_zwei' }])
  })
})
