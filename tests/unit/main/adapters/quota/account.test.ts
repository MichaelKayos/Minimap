import { it, expect, vi } from 'vitest'
import { accountQuotas } from '@src/main/adapters/quota'
import { claudeQuota } from '@src/main/adapters/quota/claude'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { CLAUDE_SAFE_MODE } from '@src/shared/cli-calls/claude'
import { cliCallsOn } from '@tests/fakes/cli-calls'

it('liest aufgeteilte Claude-Antworten ohne Prompt oder gespeicherte Session', async () => {
  const signal = new AbortController().signal
  const printClaude: ClaudeProcess['printClaude'] = async (args, options, write) => {
    expect(args).toContain('--no-session-persistence')
    // Ohne Abweichung ohne --safe-mode, aber ohne MCP-Server des Nutzers (agenten-zugriff/11).
    expect(args).not.toContain('--safe-mode')
    expect(args).toContain('--strict-mcp-config')
    expect(JSON.parse(args[args.indexOf('--mcp-config') + 1]!)).toEqual({ mcpServers: {} })
    expect(options.signal).toBe(signal)
    expect(JSON.parse(options.stdin)).toEqual({
      type: 'control_request',
      request_id: 'quota',
      request: { subtype: 'get_usage', skip_behaviors: true }
    })
    const line = JSON.stringify({
      type: 'control_response',
      response: {
        request_id: 'quota',
        subtype: 'success',
        response: { rate_limits: { seven_day: { utilization: 42 } } }
      }
    })
    write(line.slice(0, 20))
    write(line.slice(20) + '\n')
    return { exitCode: 0, stderr: '' }
  }
  const windows = await claudeQuota(cliCallsOn({ printClaude }), signal)
  expect(windows).toMatchObject([{ minutes: 10080, used: 42 }])
})
it('startet die Abfrage mit --safe-mode, wenn cli-calls.json ihn für das Kontingent setzt (Q29)', async () => {
  const seen: string[][] = []
  const printClaude: ClaudeProcess['printClaude'] = async (args) => {
    seen.push([...args])
    return { exitCode: 0, stderr: '' }
  }
  const stored = (path: string) => (path === 'claude.quota' ? CLAUDE_SAFE_MODE : {})
  await claudeQuota(cliCallsOn({ printClaude }, stored), new AbortController().signal)
  expect(seen[0]?.slice(0, 3)).toEqual(['--safe-mode', '--setting-sources', ''])
})
it('verwirft fehlgeschlagene Claude-Abfragen', async () => {
  const windows = await claudeQuota(
    cliCallsOn({ printClaude: async () => ({ reason: 'failed' }) }),
    new AbortController().signal
  )
  expect(windows).toEqual([])
})
it('erkennt Antigravity über die Programmsuche, ohne die CLI zu starten (cli-aufrufe/07)', async () => {
  const locate = vi.fn(async (provider: string) =>
    provider === 'antigravity' ? { file: '/opt/agy/bin/agy' } : { reason: 'program-missing' as const }
  )
  const source = accountQuotas(locate, 'linux', cliCallsOn({})).find((s) => s.id === 'antigravity')
  expect(await source?.installed?.()).toBe(true)
  expect(locate).toHaveBeenCalledWith('antigravity')
  const missing = accountQuotas(async () => ({ reason: 'program-incompatible' }), 'linux', cliCallsOn({}))
  expect(await missing.find((s) => s.id === 'antigravity')?.installed?.()).toBe(false)
  expect(await missing.find((s) => s.id === 'codex')?.read(new AbortController().signal)).toEqual([])
  // Ein `agy.cmd` gilt (Q30): es startet über die Shell.
  const batch = accountQuotas(async () => ({ file: 'C:\\npm\\agy.cmd' }), 'linux', cliCallsOn({}))
  expect(await batch.find((s) => s.id === 'antigravity')?.installed?.()).toBe(true)
})
