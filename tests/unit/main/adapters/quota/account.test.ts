import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { it, expect, vi } from 'vitest'
import { accountQuotas } from '@src/main/adapters/quota'
import { claudeQuota } from '@src/main/adapters/quota/claude'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'

it('liest aufgeteilte Claude-Antworten ohne Prompt oder gespeicherte Session', async () => {
  const signal = new AbortController().signal
  const printClaude: ClaudeProcess['printClaude'] = async (args, options, write) => {
    expect(args).toContain('--no-session-persistence')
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
  const windows = await claudeQuota({ printClaude }, signal)
  expect(windows).toMatchObject([{ minutes: 10080, used: 42 }])
})
it('verwirft fehlgeschlagene Claude-Abfragen', async () => {
  const windows = await claudeQuota({ printClaude: async () => ({ reason: 'failed' }) }, new AbortController().signal)
  expect(windows).toEqual([])
})
it('erkennt Antigravity im Installationsordner ohne die CLI zu starten', async () => {
  const root = await mkdtemp(join(tmpdir(), 'minimap-agy-'))
  vi.stubEnv('LOCALAPPDATA', root)
  try {
    const dir = join(root, 'agy', 'bin')
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, 'agy.exe'), '', { mode: 0o755 })
    const source = accountQuotas({ id: 'win32' }, () => undefined).find((s) => s.id === 'antigravity')
    expect(source?.installed).toBeDefined()
    expect(await source?.installed?.()).toBe(true)
  } finally {
    vi.unstubAllEnvs()
    await rm(root, { recursive: true, force: true })
  }
})
