/** Eine entzogene Freigabe beendet auch laufende Anbieter und sperrt ihre späten Antworten. */
import * as v from 'valibot'
import { afterEach, expect, it, vi } from 'vitest'
import { editableProfile } from '@src/shared/agent-inbox/profile-fields'
import { instanceId } from '@src/shared/sessions/provider-target'
import { deferred } from '@tests/support/deferred'
import { config, root, setup } from './routine-fixture'

afterEach(() => vi.useRealTimers())

async function running() {
  const fields = editableProfile()
  const gate = { held: false, current: true, policy: true, account: 'claude', unreadable: false }
  const reply = deferred<string>()
  const started = deferred<AbortSignal>()
  const read = vi.fn(async () => {
    if (gate.unreadable) throw new Error('Profil fehlt')
    return { value: { version: '1', fields } }
  })
  const fixture = await setup(
    { ...config, agent: 'worker' },
    {
      agents: () => ({ read }),
      accounts: {
        of: () => v.parse(instanceId, gate.account),
        hold: async () => (gate.held ? { reason: 'account-missing' } : undefined),
        stopIn: () => undefined
      },
      policy: { allows: () => gate.policy },
      turnsFor: () => ({
        current: () => gate.current,
        turns: {
          async *startTurn(_input, signal) {
            started.resolve(signal)
            yield { kind: 'result', decision: { kind: 'reply', body: await reply.promise } }
          }
        }
      })
    }
  )
  fixture.ticket(root)
  await vi.advanceTimersByTimeAsync(1)
  expect(await fixture.latest()).toMatchObject({ status: 'running' })
  return { ...fixture, fields, gate, read, reply, signal: await started.promise }
}

it.each(['Profil', 'Lesefehler', 'Kontowechsel', 'Kontosperre', 'Anbieter', 'Richtlinie'])(
  'bricht beim Entzug während des Laufs ab und verwirft die Antwort (%s)',
  async (reason) => {
    const { gate, fields, signal, reply, latest, publish, service } = await running()
    if (reason === 'Profil') fields.body += ' Zusatz'
    if (reason === 'Lesefehler') gate.unreadable = true
    if (reason === 'Kontowechsel') gate.account = 'claude-2'
    if (reason === 'Kontosperre') gate.held = true
    if (reason === 'Anbieter') gate.current = false
    if (reason === 'Richtlinie') gate.policy = false
    await vi.advanceTimersByTimeAsync(1000)
    expect(signal.aborted).toBe(true)
    reply.resolve('Zu spät')
    await vi.advanceTimersByTimeAsync(1)
    expect((await latest())?.status).toBe('blocked')
    expect(publish).not.toHaveBeenCalled()
    service.dispose()
    expect(vi.getTimerCount()).toBe(0)
  }
)

it('prüft vor Übernahme einer schnellen Antwort noch einmal', async () => {
  const { fields, reply, latest, publish, service } = await running()
  fields.activation = 'disabled'
  reply.resolve('Zu spät')
  await vi.advanceTimersByTimeAsync(1)
  expect((await latest())?.status).toBe('blocked')
  expect(publish).not.toHaveBeenCalled()
  service.dispose()
  expect(vi.getTimerCount()).toBe(0)
})

it('überlappt langsame Profilprüfungen nicht und stoppt während des Lesens sofort', async () => {
  const { read, fields, reply, signal, service, target, latest, publish } = await running()
  const blocked = deferred<Awaited<ReturnType<typeof read>>>()
  read.mockClear().mockReturnValueOnce(blocked.promise)
  await vi.advanceTimersByTimeAsync(5000)
  expect(read).toHaveBeenCalledOnce()
  await service.order(root, { ...target, kind: 'stop', run: (await latest())!.id })
  expect(signal.aborted).toBe(true)
  reply.resolve('Zu spät')
  await vi.advanceTimersByTimeAsync(1)
  expect((await latest())?.status).toBe('interrupted')
  blocked.resolve({ value: { version: '1', fields } })
  await vi.advanceTimersByTimeAsync(3000)
  expect(read).toHaveBeenCalledOnce()
  expect(publish).not.toHaveBeenCalled()
  service.dispose()
  expect(vi.getTimerCount()).toBe(0)
})

it.each([
  [config, 'sonnet'],
  [{ ...config, provider: 'claude-code', model: 'default' }, 'sonnet'],
  [{ ...config, provider: 'claude-code', model: 'opus' }, 'opus'],
  [{ ...config, provider: 'codex' }, undefined]
] as const)('wählt sonnet nur für Claude ohne Agent und Modell (%#)', async (settings, expected) => {
  const readRoutineReply = vi.fn(async () => 'Antwort')
  const { ticket, service, latest } = await setup(settings, {
    turnsFor: () => ({ current: () => true, turns: { startTurn: vi.fn() } }),
    readRoutineReply
  })
  ticket(root)
  await vi.advanceTimersByTimeAsync(1)
  expect((await latest())?.status).toBe('done')
  expect(readRoutineReply).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ model: expected }),
    expect.anything(),
    expect.any(Function)
  )
  service.dispose()
})
