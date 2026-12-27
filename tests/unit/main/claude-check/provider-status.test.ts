import { describe, expect, it, vi } from 'vitest'
import type { ProvidersCheckStatus } from '@src/shared/agent-provider'
import type { ClaudeStatus } from '@src/shared/claude-check'
import type { AgentProvider } from '@src/main/ports/agent-provider'
import { providerStatusKeeper } from '@src/main/claude-check/provider-status'

const claudeFailed: ClaudeStatus = {
  state: 'failed',
  missing: 'Claude Code fehlt.',
  fix: { kind: 'install', command: 'npm i' },
  details: ''
}

const makeProvider = (id: string, authStatus: AgentProvider['authStatus']): AgentProvider => ({
  id,
  authStatus
})

describe('Anbieteragnostische Startprüfung (providerStatusKeeper)', () => {
  it('meldet anyReady=true, wenn Claude fehlt aber Gemini bereit ist', async () => {
    const seen: ProvidersCheckStatus[] = []
    const keeper = providerStatusKeeper({
      providers: [makeProvider('claude', async () => 'unavailable'), makeProvider('gemini', async () => 'signed-in')],
      checkClaude: async () => claudeFailed,
      changed: (status) => seen.push(status)
    })

    keeper.start()
    expect(keeper.status()).toEqual({
      state: 'checking',
      providers: [
        { id: 'claude', state: 'checking' },
        { id: 'gemini', state: 'checking' }
      ],
      anyReady: false
    })

    await vi.waitFor(() => expect(keeper.status().state).toBe('ok'))
    expect(keeper.status()).toEqual({
      state: 'ok',
      providers: [
        { id: 'claude', state: 'unavailable', detail: 'Claude Code fehlt.' },
        { id: 'gemini', state: 'ready' }
      ],
      anyReady: true
    })
    expect(seen.map((s) => s.state)).toEqual(['checking', 'ok'])
  })

  it('meldet unavailable und anyReady=false, wenn kein Anbieter bereit ist (signed-out / unavailable)', async () => {
    const keeper = providerStatusKeeper({
      providers: [makeProvider('claude', async () => 'unavailable'), makeProvider('gemini', async () => 'signed-out')],
      checkClaude: async () => claudeFailed,
      changed: () => undefined
    })

    keeper.start()
    await vi.waitFor(() => expect(keeper.status().state).toBe('unavailable'))
    expect(keeper.status()).toEqual({
      state: 'unavailable',
      providers: [
        { id: 'claude', state: 'unavailable', detail: 'Claude Code fehlt.' },
        { id: 'gemini', state: 'signed-out' }
      ],
      anyReady: false
    })
  })

  it('teilt eine laufende Prüfung und erlaubt danach eine erneute Prüfung mit recheck', async () => {
    let geminiState: 'signed-out' | 'signed-in' = 'signed-out'
    const authStatus = vi.fn(async () => geminiState)
    const checkClaude = vi.fn(async (): Promise<ClaudeStatus> => claudeFailed)
    const keeper = providerStatusKeeper({
      providers: [makeProvider('claude', async () => 'unavailable'), makeProvider('gemini', authStatus)],
      checkClaude,
      changed: () => undefined
    })

    keeper.start()
    await vi.waitFor(() => expect(keeper.status().state).toBe('unavailable'))

    geminiState = 'signed-in'
    const first = keeper.recheck()
    const second = keeper.recheck()
    expect(first).toBe(second)
    await expect(first).resolves.toMatchObject({
      state: 'ok',
      anyReady: true,
      providers: [
        { id: 'claude', state: 'unavailable', detail: 'Claude Code fehlt.' },
        { id: 'gemini', state: 'ready' }
      ]
    })
    expect(authStatus).toHaveBeenCalledTimes(2)
  })

  it('fängt Fehler einzelner Anbieter sauber ab, ohne die Gesamtprüfung abzubrechen', async () => {
    const onError = vi.fn()
    const keeper = providerStatusKeeper({
      providers: [
        makeProvider('claude', async () => 'signed-in'),
        makeProvider('gemini', async () => {
          throw new Error('agy kaputt')
        })
      ],
      checkClaude: async () => ({ state: 'ok' }),
      changed: () => undefined,
      onError
    })

    keeper.start()
    await vi.waitFor(() => expect(keeper.status().state).toBe('ok'))
    expect(keeper.status()).toEqual({
      state: 'ok',
      providers: [
        { id: 'claude', state: 'ready' },
        { id: 'gemini', state: 'unavailable', detail: 'agy kaputt' }
      ],
      anyReady: true
    })
    expect(onError).toHaveBeenCalledOnce()
  })
})
