import { describe, expect, it, vi } from 'vitest'
import type { ClaudeCheckResult, ClaudeStatus } from '../../../../src/shared/claude-check'
import { claudeStatusKeeper } from '../../../../src/main/claude-check/claude-status'

const missing: ClaudeCheckResult = {
  ok: false,
  missing: 'Claude Code fehlt.',
  fix: { kind: 'install', command: 'npm i' },
  details: 'nicht gefunden'
}

/** Eine Prüfung, deren Ergebnis der Test freigibt. */
function controlledCheck() {
  const releases: ((result: ClaudeCheckResult) => void)[] = []
  const check = vi.fn(() => new Promise<ClaudeCheckResult>((resolve) => releases.push(resolve)))
  return { check, release: (result: ClaudeCheckResult) => releases.shift()!(result) }
}

describe('Claude Code im Hintergrund prüfen (app-rahmen/32)', () => {
  it('beginnt beim Start, meldet „prüft“ und danach das Ergebnis', async () => {
    const { check, release } = controlledCheck()
    const seen: ClaudeStatus[] = []
    const keeper = claudeStatusKeeper(check, (status) => seen.push(status))
    keeper.start()
    keeper.start()
    expect(check).toHaveBeenCalledOnce()
    expect(keeper.status()).toEqual({ state: 'checking' })
    release({ ok: true })
    await vi.waitFor(() => expect(keeper.status()).toEqual({ state: 'ok' }))
    expect(seen).toEqual([{ state: 'checking' }, { state: 'ok' }])
  })

  it('fragt ein Fenster vor dem Start, beginnt die Prüfung', () => {
    const { check } = controlledCheck()
    const keeper = claudeStatusKeeper(check, () => undefined)
    expect(keeper.status()).toEqual({ state: 'checking' })
    expect(check).toHaveBeenCalledOnce()
  })

  it('ein Erfolg gilt bis zum Ende: „Erneut prüfen“ prüft dann nicht neu', async () => {
    const { check, release } = controlledCheck()
    const keeper = claudeStatusKeeper(check, () => undefined)
    keeper.start()
    release({ ok: true })
    await expect(keeper.recheck()).resolves.toEqual({ state: 'ok' })
    expect(check).toHaveBeenCalledOnce()
  })

  it('nach einem Fehler prüft „Erneut prüfen“ neu, nie zwei Prüfungen zugleich', async () => {
    const { check, release } = controlledCheck()
    const seen: ClaudeStatus[] = []
    const keeper = claudeStatusKeeper(check, (status) => seen.push(status))
    keeper.start()
    release(missing)
    await vi.waitFor(() => expect(keeper.status().state).toBe('failed'))
    expect(keeper.status()).toEqual({
      state: 'failed',
      missing: 'Claude Code fehlt.',
      fix: missing.ok ? undefined : missing.fix,
      details: 'nicht gefunden'
    })

    const first = keeper.recheck()
    const second = keeper.recheck()
    expect(check).toHaveBeenCalledTimes(2)
    release({ ok: true })
    await expect(first).resolves.toEqual({ state: 'ok' })
    await expect(second).resolves.toEqual({ state: 'ok' })
    expect(seen.map((status) => status.state)).toEqual(['checking', 'failed', 'checking', 'ok'])
  })

  it('ein unerwarteter Wurf wird ein Fehler mit Meldung, kein hängender Stand', async () => {
    const onError = vi.fn()
    const keeper = claudeStatusKeeper(
      () => Promise.reject(new Error('kaputt')),
      () => undefined,
      onError
    )
    keeper.start()
    await vi.waitFor(() => expect(keeper.status().state).toBe('failed'))
    expect(keeper.status()).toMatchObject({ missing: 'kaputt' })
    expect(onError).toHaveBeenCalledOnce()
  })
})
