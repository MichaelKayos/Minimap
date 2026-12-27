import { describe, expect, it, vi } from 'vitest'
import { useSetupRun } from '@src/renderer/src/composables/use-setup-run'
import type { SetupResult } from '@src/shared/setup/model'

const done: SetupResult = { kind: 'done', created: ['AGENTS.md', 'GLOSSARY.md'], initPrompt: 'Prüfe', ticket: 't1' }

function setup(options: { result?: Promise<SetupResult>; canSubmit?: boolean; startWanted?: boolean } = {}) {
  const calls: string[] = []
  const services = {
    run: vi.fn(() => options.result ?? Promise.resolve(done)),
    close: vi.fn(() => void calls.push('close')),
    notice: vi.fn((text: string) => void calls.push('notice ' + text)),
    startSession: vi.fn(() => Promise.resolve())
  }
  const inputs = {
    canSubmit: () => options.canSubmit ?? true,
    request: () => ({ language: 'de' as const }),
    reload: vi.fn(() => Promise.resolve()),
    startWanted: () => options.startWanted ?? true,
    providerId: () => 'claude' as const
  }
  return { run: useSetupRun(inputs, services), services, inputs, calls }
}

describe('useSetupRun: Einrichten im Dialog Projekt einrichten (infrastructure/27)', () => {
  it('schreibt, schließt, meldet und startet die Einrichtungs-Session am Ticket', async () => {
    const { run, services, calls } = setup()
    await run.submit()
    expect(services.run).toHaveBeenCalledWith({ language: 'de' })
    expect(run.result.value).toEqual(done)
    expect(calls[0]).toBe('close')
    expect(calls[1]).toMatch(/^notice .*2/)
    expect(services.startSession).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: 'Prüfe', ticket: 't1', providerId: 'claude' })
    )
    expect(run.busy.value).toBe(false)
  })

  it('ohne Haken oder bereiten Anbieter bleibt der Dialog offen und startet nichts', async () => {
    const { run, services } = setup({ startWanted: false })
    await run.submit()
    expect(services.close).not.toHaveBeenCalled()
    expect(services.startSession).not.toHaveBeenCalled()
  })

  it('ein abgelehnter Aufruf wird zum Fehler, und der Plan lädt neu', async () => {
    const { run, services, inputs } = setup({ result: Promise.reject(new Error('weg')) })
    await run.submit()
    expect(run.result.value?.kind).toBe('failed')
    expect(inputs.reload).toHaveBeenCalledOnce()
    expect(services.startSession).not.toHaveBeenCalled()
  })

  it('scheitert der Start der Session, sagt es eine zweite Meldung', async () => {
    const { run, services } = setup()
    services.startSession.mockRejectedValueOnce(new Error('kein Anbieter'))
    await run.submit()
    expect(services.notice).toHaveBeenCalledTimes(2)
    expect(services.notice.mock.calls[1]?.[0]).toContain('kein Anbieter')
  })

  it('gesperrt tut es nichts', async () => {
    const { run, services } = setup({ canSubmit: false })
    await run.submit()
    expect(services.run).not.toHaveBeenCalled()
  })
})
