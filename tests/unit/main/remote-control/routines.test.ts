import { deferred } from '@tests/support/deferred'
import { editableProfile } from '@src/shared/agent-inbox/profile-fields'
import { jsonProviderRules } from '@src/main/adapters/app-data/provider-profile'
import { fakeOllamaTurns } from '@tests/fakes/ollama-turns'
import { createProviderPolicy } from '@src/main/providers'
import * as v from 'valibot'
import { instanceId } from '@src/shared/sessions/provider-target'
import { afterEach, expect, it, vi } from 'vitest'
import { config, root, setup, first } from './routine-fixture'

afterEach(() => vi.useRealTimers())
it('grenzt Projekte ab, startet einmal und meldet nur die Kennungen des gespeicherten Ergebnisses', async () => {
  const { service, target, latest, ticket, publish, prompts, stop } = await setup()
  ticket('/other')
  expect(await latest()).toBeUndefined()
  ticket(root)
  expect((await latest())?.status).toBe('running')
  expect(await service.order(root, { kind: 'run', ...target })).toEqual({ reason: 'conflict' })
  await vi.advanceTimersByTimeAsync(1)
  expect(prompts).toHaveLength(1)
  expect(prompts[0]).toContain('notes.md')
  expect(prompts[0]).toContain('Notes')
  expect(await latest()).toMatchObject({ status: 'done', result: 'Answer' })
  expect(publish).toHaveBeenCalledWith('routine.completed', {
    environment: root,
    routine: target.id,
    run: (await latest())?.id
  })
  service.dispose()
  expect(stop).toHaveBeenCalledOnce()
})
it('startet zur Ortszeit nur einmal und achtet die Pause', async () => {
  const { service, target, prompts } = await setup({ ...config, trigger: 'daily' })
  vi.setSystemTime(new Date(2026, 1, 1, 8, 59, 59))
  await vi.advanceTimersByTimeAsync(60000)
  expect(prompts).toHaveLength(1)
  await service.order(root, { kind: 'toggle', ...target })
  vi.setSystemTime(new Date(2026, 1, 2, 8, 59, 59))
  await vi.advanceTimersByTimeAsync(60000)
  expect(prompts).toHaveLength(1)
  expect(await service.order(root, { kind: 'remove', ...target })).toEqual({ reason: 'conflict' })
  service.dispose()
})
it('ersetzt ein fehlendes Profil nicht still durch den Standard', async () => {
  const { service, target, latest, publish, prompts } = await setup({ ...config, agent: 'missing' })
  await service.order(root, { kind: 'run', ...target })
  await vi.advanceTimersByTimeAsync(1)
  expect((await latest())?.status).toBe('blocked')
  expect(prompts).toHaveLength(0)
  expect(publish).not.toHaveBeenCalled()
  service.dispose()
})
it('meldet ohne gespeichertes Ergebnis keinen Erfolg', async () => {
  const { service, target, publish, failWrite } = await setup()
  await service.order(root, { kind: 'run', ...target })
  failWrite()
  await vi.advanceTimersByTimeAsync(1)
  expect(publish).not.toHaveBeenCalled()
  service.dispose()
})
it('stoppt nur den angezeigten Lauf und meldet dafür keinen Erfolg', async () => {
  const { service, target, latest, publish } = await setup()
  await service.order(root, { kind: 'run', ...target })
  const stop = { kind: 'stop', ...target, run: (await latest())!.id } as const
  await service.order(root, stop)
  await vi.advanceTimersByTimeAsync(1)
  expect((await latest())?.status).toBe('interrupted')
  expect(publish).not.toHaveBeenCalled()
  await service.order(root, { kind: 'run', ...target })
  expect(await service.order(root, stop)).toEqual({ reason: 'conflict' })
  await vi.advanceTimersByTimeAsync(1)
  expect((await latest())?.status).toBe('done')
  service.dispose()
})
it('behält beim Bearbeiten das Protokoll und entfernt es mit der Routine', async () => {
  const { service, target, ticket, prompts } = await setup()
  const saved = first(
    await service.order(root, { kind: 'save', previous: target, config: { ...config, enabled: false } })
  )
  ticket(root)
  expect(prompts).toHaveLength(0)
  const next = { id: saved.id, revision: saved.revision }
  for (let i = 0; i < 11; i++) {
    await service.order(root, { kind: 'run', ...next })
    await vi.advanceTimersByTimeAsync(1)
  }
  const edited = first(await service.order(root, { kind: 'save', previous: next, config }))
  expect(edited.runs).toHaveLength(10)
  expect(edited.runs[0]?.revision).toBe(next.revision)
  expect(await service.order(root, { kind: 'remove', id: edited.id, revision: edited.revision })).toEqual({
    rows: [],
    providers: ['claude-code']
  })
  service.dispose()
})

it.each(['codex', 'gemini', 'ollama'] as const)(
  'führt %s ohne Claude-Konto mit neuen, nur lesenden Sessions aus',
  async (provider) => {
    const started = vi.fn()
    const { service, target, ticket, latest, publish, prompts } = await setup(
      { ...config, provider, model: 'demo:1' },
      {
        accounts: {
          of: () => undefined,
          hold: async (account) => (account === 'codex' ? undefined : { reason: 'account-missing' }),
          stopIn: () => undefined
        },
        turnsFor: (id) =>
          id !== provider
            ? undefined
            : {
                current: () => true,
                turns: {
                  async *startTurn(input, signal) {
                    started(input, signal.aborted)
                    yield { kind: 'session-bound', sessionId: input.session.id }
                    yield { kind: 'result', decision: { kind: 'reply', body: 'Summary' } }
                  }
                }
              }
      }
    )
    expect(await service.order(root, { kind: 'list' })).toMatchObject({ providers: [provider] })
    ticket(root)
    await vi.advanceTimersByTimeAsync(1)
    const firstId = (await latest())!.id
    expect(await latest()).toMatchObject({ status: 'done', result: 'Summary', provider })
    expect(started).toHaveBeenCalledWith(
      expect.objectContaining({
        cwd: root,
        capabilityProfile: 'read-only',
        ephemeral: true,
        model: 'demo:1',
        prompt: expect.stringContaining('notes.md'),
        session: { kind: 'new', id: firstId }
      }),
      false
    )
    await service.order(root, { kind: 'run', ...target })
    await vi.advanceTimersByTimeAsync(1)
    expect((await latest())?.id).not.toBe(firstId)
    expect(publish).toHaveBeenCalledTimes(2)
    expect(prompts).toEqual([])
    service.dispose()
  }
)
it('wechselt bei einem fehlenden Anbieter nicht zu Claude', async () => {
  const { service, target, latest, prompts, publish } = await setup({ ...config, provider: 'codex' })
  await service.order(root, { kind: 'run', ...target })
  await vi.advanceTimersByTimeAsync(1)
  expect((await latest())?.status).toBe('blocked')
  expect(prompts).toEqual([])
  expect(publish).not.toHaveBeenCalled()
  service.dispose()
})
it('übernimmt nach einer verweigerten Freigabe keine Antwort', async () => {
  const { service, target, latest, publish } = await setup(
    { ...config, provider: 'gemini' },
    {
      turnsFor: () => ({
        current: () => true,
        turns: {
          async *startTurn() {
            yield { kind: 'permission-required' }
            yield { kind: 'result', decision: { kind: 'reply', body: 'Ignored' } }
          }
        }
      })
    }
  )
  await service.order(root, { kind: 'run', ...target })
  await vi.advanceTimersByTimeAsync(1)
  expect((await latest())?.status).toBe('failed')
  expect(publish).not.toHaveBeenCalled()
  service.dispose()
})

it('nimmt das Modell aus dem freigegebenen Profil und sperrt einen späteren Anbieterwechsel', async () => {
  const fields = editableProfile()
  Object.assign(fields, { provider: 'ollama', model: 'local:1', body: 'Review the text' })
  const start = vi.fn()
  const { service, target, latest, publish } = await setup(
    { ...config, provider: 'ollama', agent: 'reviewer' },
    {
      agents: () => ({ read: async () => ({ value: { version: '1', fields } }) }),
      turnsFor: () => ({
        current: () => true,
        turns: {
          async *startTurn(input) {
            start(input)
            yield { kind: 'result', decision: { kind: 'reply', body: 'Done' } }
          }
        }
      })
    }
  )
  await service.order(root, { kind: 'run', ...target })
  await vi.advanceTimersByTimeAsync(1)
  expect(start).toHaveBeenCalledWith(
    expect.objectContaining({ agentId: 'reviewer', model: 'local:1', prompt: expect.stringContaining(fields.body) })
  )
  fields.provider = 'codex'
  await service.order(root, { kind: 'run', ...target })
  await vi.advanceTimersByTimeAsync(1)
  expect((await latest())?.status).toBe('blocked')
  expect(start).toHaveBeenCalledOnce()
  expect(publish).toHaveBeenCalledOnce()
  service.dispose()
})

it('bricht beim Schließen ab und verwirft auch nach dem Wiederöffnen die späte Antwort', async () => {
  let project = new AbortController()
  let signal: AbortSignal | undefined
  const response = deferred<string>()
  const { service, target, latest, publish } = await setup(
    { ...config, provider: 'gemini' },
    {
      signalFor: () => project.signal,
      turnsFor: () => ({
        current: () => true,
        turns: {
          async *startTurn(_input, active) {
            signal = active
            yield { kind: 'result', decision: { kind: 'reply', body: await response.promise } }
          }
        }
      })
    }
  )
  await service.order(root, { kind: 'run', ...target })
  await vi.advanceTimersByTimeAsync(1)
  expect(signal?.aborted).toBe(false)
  project.abort()
  project = new AbortController()
  expect(signal?.aborted).toBe(true)
  response.resolve('Late')
  await vi.advanceTimersByTimeAsync(1)
  expect((await latest())?.status).toBe('interrupted')
  expect(publish).not.toHaveBeenCalled()
  service.dispose()
})

it('überspringt den ganzen Termin, wenn der manuelle Lauf erst nach dem ersten Takt endet', async () => {
  const response = deferred<string>()
  const { service, target, publish, latest } = await setup(
    { ...config, trigger: 'daily' },
    {
      turnsFor: () => ({
        current: () => true,
        turns: {
          async *startTurn() {
            yield { kind: 'result', decision: { kind: 'reply', body: await response.promise } }
          }
        }
      })
    }
  )
  vi.setSystemTime(new Date(2026, 1, 1, 8, 59, 50))
  await service.order(root, { kind: 'run', ...target })
  await vi.advanceTimersByTimeAsync(16000)
  response.resolve('Ready')
  await vi.advanceTimersByTimeAsync(45000)
  expect(publish).toHaveBeenCalledOnce()
  expect((await latest())?.source).toBe('manual')
  vi.setSystemTime(new Date(2026, 1, 2, 8, 59, 59))
  await vi.advanceTimersByTimeAsync(16000)
  expect((await latest())?.source).toBe('daily')
  service.dispose()
})

it('beginnt keinen Turn bei bekanntem Codex-Limit', async () => {
  const hold = vi.fn(async () => ({ reason: 'rate-limited', open: true }) as const)
  const readRoutineReply = vi.fn()
  const { service, target, latest, publish } = await setup(
    { ...config, provider: 'codex' },
    {
      accounts: { of: () => undefined, stopIn: () => undefined, hold },
      turnsFor: () => ({ current: () => true, turns: { startTurn: vi.fn() } }),
      readRoutineReply
    }
  )
  await service.order(root, { kind: 'run', ...target })
  await vi.advanceTimersByTimeAsync(1)
  expect(hold).toHaveBeenCalledWith('codex', root)
  expect(readRoutineReply).not.toHaveBeenCalled()
  expect((await latest())?.status).toBe('blocked')
  expect(publish).not.toHaveBeenCalled()
  service.dispose()
})
it('verlangt vor dem Speichern ein konkretes Ollama-Modell, auch im Profil', async () => {
  const fields = editableProfile()
  fields.provider = 'ollama'
  const { service, target } = await setup(config, {
    agents: () => ({ read: async () => ({ value: { version: '1', fields } }) })
  })
  for (const agent of ['', 'reviewer']) {
    const saved = await service.order(root, {
      kind: 'save',
      previous: target,
      config: { ...config, provider: 'ollama', agent }
    })
    expect(saved).toEqual({ reason: 'model' })
  }
  expect(first(await service.order(root, { kind: 'list' })).revision).toBe(target.revision)
  service.dispose()
})

it.each(['claude-code', 'codex', 'gemini', 'ollama'] as const)(
  'nutzt die freigegebenen Agentenrechte für %s und blockiert geänderte Rechte',
  async (provider) => {
    const fields = editableProfile()
    Object.assign(fields, { provider, capabilityProfile: 'workspace', model: 'demo', effort: 'high' })
    const start = vi.fn()
    const { service, target, ticket, latest, publish } = await setup(
      { ...config, provider, agent: 'worker', capabilityProfile: 'workspace' },
      {
        agents: () => ({ read: async () => ({ value: { version: '1', fields } }) }),
        turnsFor: (id) => ({
          current: () => true,
          turns: {
            async *startTurn(input) {
              start(id, input)
              yield { kind: 'result', decision: { kind: 'reply', body: 'Done' } }
            }
          }
        })
      }
    )
    ticket(root)
    await vi.advanceTimersByTimeAsync(1)
    expect(start).toHaveBeenCalledWith(
      provider === 'claude-code' ? 'claude' : provider,
      expect.objectContaining({ agentId: 'worker', capabilityProfile: 'workspace', model: 'demo', effort: 'high' })
    )
    expect(await latest()).toMatchObject({ status: 'done', capabilityProfile: 'workspace' })
    fields.capabilityProfile = 'read-only'
    await service.order(root, { kind: 'run', ...target })
    await vi.advanceTimersByTimeAsync(1)
    expect((await latest())?.status).toBe('blocked')
    expect(start).toHaveBeenCalledOnce()
    expect(publish).toHaveBeenCalledOnce()
    service.dispose()
  }
)
it('erteilt alten Claude-Aufträgen keinen stillen Projektzugriff', async () => {
  const legacy = { ...config }
  delete legacy.capabilityProfile
  const { service, ticket, latest, prompts } = await setup(legacy)
  ticket(root)
  await vi.advanceTimersByTimeAsync(1)
  expect((await latest())?.status).toBe('blocked')
  expect(prompts).toEqual([])
  service.dispose()
})

it.each(['Konto', 'Startplatz'])('prüft das Profil nach dem Warten auf %s erneut', async (phase) => {
  const fields = editableProfile()
  fields.capabilityProfile = 'workspace'
  const revoke = vi.fn(() => {
    fields.capabilityProfile = 'read-only'
  })
  const { service, target, latest, prompts, publish } = await setup(
    { ...config, agent: 'worker', capabilityProfile: 'workspace' },
    {
      agents: () => ({ read: async () => ({ value: { version: '1', fields } }) }),
      accounts: {
        of: () => v.parse(instanceId, 'claude'),
        stopIn: () => undefined,
        async hold() {
          if (phase === 'Konto') revoke()
          return undefined
        }
      },
      lease: (_id, work) => {
        if (phase === 'Startplatz') revoke()
        return work()
      }
    }
  )
  await service.order(root, { kind: 'run', ...target })
  await vi.advanceTimersByTimeAsync(1)
  expect(revoke).toHaveBeenCalledOnce()
  expect((await latest())?.status).toBe('blocked')
  expect(prompts).toEqual([])
  expect(publish).not.toHaveBeenCalled()
  service.dispose()
})

it('startet nach Rechteentzug bei der Ollama-Modellabfrage keine Werkzeuge', async () => {
  const fields = editableProfile()
  Object.assign(fields, { provider: 'ollama', capabilityProfile: 'workspace', model: 'demo' })
  const policy = createProviderPolicy(jsonProviderRules({ read: () => ({ ok: true, value: {} }) }), 'posix', 'ollama')
  const show = vi.fn(async () => {
    fields.capabilityProfile = 'read-only'
    return { value: { capabilities: ['completion', 'tools'] as ('completion' | 'tools')[] } }
  })
  const chat = vi.fn(async () => ({ reason: 'server-unreachable' as const }))
  const tools = vi.fn(async () => ({ reason: 'aborted' as const }))
  const fake = fakeOllamaTurns({ model: () => 'server-unreachable' }, { api: { show, chat }, tools })
  const { service, target, latest, publish } = await setup(
    { ...config, provider: 'ollama', agent: 'worker', capabilityProfile: 'workspace' },
    {
      agents: () => ({ read: async () => ({ value: { version: '1', fields } }) }),
      turnsFor: () => ({ current: () => true, turns: policy.turns(fake.turns, 'ollama', 'routine', root) })
    }
  )
  await service.order(root, { kind: 'run', ...target })
  await vi.advanceTimersByTimeAsync(1)
  expect(show).toHaveBeenCalledOnce()
  expect(tools).not.toHaveBeenCalled()
  expect(chat).not.toHaveBeenCalled()
  expect((await latest())?.status).toBe('blocked')
  expect(publish).not.toHaveBeenCalled()
  service.dispose()
})
