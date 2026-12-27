import { describe, it, expect, vi } from 'vitest'
import { accountQuotas } from '@src/main/adapters/quota'
import { claudeAccountQuota, claudeQuota } from '@src/main/adapters/quota/claude'
import { noPrograms } from '@tests/fakes/programs'
import type { AccountLogin, CliCalls, LocateProgram, Readable } from '@src/main/ports/agent-cli'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { CLAUDE_SAFE_MODE } from '@tests/fakes/safe-mode'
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
  const quotas = (find: LocateProgram) => accountQuotas(cliCallsOn({}, undefined, { ...noPrograms, locate: find }))
  const source = quotas(locate).find((s) => s.id === 'antigravity')
  expect(await source?.installed?.()).toBe(true)
  expect(locate).toHaveBeenCalledWith('antigravity')
  const missing = quotas(async () => ({ reason: 'program-incompatible' }))
  expect(await missing.find((s) => s.id === 'antigravity')?.installed?.()).toBe(false)
  expect(await missing.find((s) => s.id === 'codex')?.read(new AbortController().signal)).toEqual([])
  // Ein `agy.cmd` gilt (Q30): es startet über sein Ziel.
  const batch = quotas(async () => ({ file: 'C:\\npm\\agy.cmd' }))
  expect(await batch.find((s) => s.id === 'antigravity')?.installed?.()).toBe(true)
})

describe('Quelle eines Kontos (mehrere-konten/09)', () => {
  const login = { loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty', subscriptionType: 'max' }
  const usage = {
    type: 'control_response',
    response: { request_id: 'quota', subtype: 'success', response: { rate_limits: { five_hour: { utilization: 7 } } } }
  }
  function setup(
    readable: Readable,
    status: object = { ...login, email: 'a@example.invalid', orgId: 'org' },
    more: Partial<CliCalls> = {},
    windows = true
  ) {
    const starts: string[] = []
    const printClaude: ClaudeProcess['printClaude'] = async (args, _options, write) => {
      const auth = args.includes('auth')
      starts.push(auth ? 'auth' : 'quota')
      write(JSON.stringify(auth ? status : windows ? usage : {}) + '\n')
      return { exitCode: 0, stderr: '' }
    }
    const source = claudeAccountQuota('claude:arbeit', { ...cliCallsOn({ printClaude }), ...more }, () => readable)
    return { starts, read: () => source.read(new AbortController().signal) }
  }

  it('liest ohne weitere Konten mit genau dem einen Aufruf von bisher', async () => {
    const { starts, read } = setup(true)
    expect(await read()).toMatchObject([{ used: 7 }])
    expect(starts).toEqual(['quota'])
  })

  it('startet für ein doppeltes Konto nichts', async () => {
    const { starts, read } = setup(false)
    expect(await read()).toEqual([])
    expect(starts).toEqual([])
  })

  it('prüft sonst zuerst die Anmeldung und reicht nur ihre gehashte Kennung weiter', async () => {
    const fits = vi.fn((_login: AccountLogin) => true)
    const { starts, read } = setup(fits)
    expect(await read()).toMatchObject([{ used: 7 }])
    expect(starts).toEqual(['auth', 'quota'])
    expect(fits.mock.calls).toEqual([[{ accountId: expect.stringMatching(/^[a-f0-9]{64}$/) }]])
  })

  it.each([
    ['abgemeldet', { loggedIn: false }, true],
    ['Anmeldung eines früheren Kontos', undefined, false]
  ])('%s: keine Fenster und keine Abfrage', async (_name, status, fits) => {
    const { starts, read } = setup(() => fits, status)
    expect(await read()).toEqual([])
    expect(starts).toEqual(['auth'])
  })

  it('Zugang über die API: keine Fenster und kein Fehler', async () => {
    const api = { loggedIn: true, authMethod: 'api_key' }
    expect(await setup(() => true, api, {}, false).read()).toEqual([])
  })

  it('bei nur einem Konto erfährt das Register erst ohne Fenster, ob die Anmeldung wechselte', async () => {
    const admit = vi.fn(() => undefined)
    const known = { admit, accountIds: () => ({ own: 'o', known: 'k' }) }
    const api = { loggedIn: true, authMethod: 'api_key' }
    await setup(true, api, known).read()
    expect(admit).not.toHaveBeenCalled()
    await setup(true, api, known, false).read()
    expect(admit).toHaveBeenCalledExactlyOnceWith({})
  })
})
