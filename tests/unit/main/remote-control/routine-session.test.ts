import { beginTurn } from '@src/main/sessions'
import { testSessionRegister } from '@tests/fakes/session-service'
import { memoryAppData } from '@tests/fakes/app-data'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { SESSION_AGENT_ID } from '@src/shared/agent-api/caller-tokens'
import { createProviderPolicy } from '@src/main/providers'
import * as v from 'valibot'
import { instanceId } from '@src/shared/sessions/provider-target'
import { afterEach, expect, it, vi } from 'vitest'
import { config, root, setup } from './routine-fixture'

afterEach(() => vi.useRealTimers())
async function connected() {
  const file = storedFile(memoryAppData().appData, APP_FILES.sessionRegister)
  const book = testSessionRegister(file, { error: vi.fn() })
  const account = v.parse(instanceId, 'claude')
  const policy = createProviderPolicy(
    () => [],
    'posix',
    account,
    undefined,
    undefined,
    undefined,
    undefined,
    beginTurn(book)
  )
  const { service, ticket, latest, publish, target, withoutLastFinished } = await setup(config, {
    turnsFor: (id) => ({
      current: () => true,
      turns: policy.turns(
        {
          async *startTurn(input) {
            yield { kind: 'session-bound', sessionId: input.session.id }
            yield { kind: 'result', decision: { kind: 'reply', body: 'Ergebnis' } }
          }
        },
        id,
        'routine',
        root
      )
    })
  })
  return { file, book, service, ticket, latest, publish, target, withoutLastFinished }
}
it('verbindet Ereignis, Protokoll und Agentensession über dieselbe Laufkennung', async () => {
  const { book, service, ticket, latest, publish } = await connected()
  ticket(root)
  await vi.advanceTimersByTimeAsync(1)
  const run = await latest()
  expect(run).toMatchObject({ status: 'done', result: 'Ergebnis' })
  expect(publish).toHaveBeenCalledWith('routine.completed', expect.objectContaining({ run: run?.id }))
  const rows = book.read.snapshot().records
  expect(rows).toMatchObject([
    { id: run?.id, origin: { agent: SESSION_AGENT_ID, singleTurn: 'routine' }, lifecycle: 'ended', reason: 'exited' }
  ])
  expect(JSON.stringify(rows)).not.toContain(config.prompt)
  service.dispose()
  book.dispose()
})

it('meldet einen fehlgeschlagenen Start im Protokoll und erlaubt die Wiederholung', async () => {
  const { file, book, service, ticket, latest, publish } = await connected()
  for (let attempt = 0; attempt < 10; attempt++) {
    vi.spyOn(file, 'update').mockReturnValueOnce({ ok: false, reason: 'io' })
    ticket(root)
    await vi.advanceTimersByTimeAsync(1)
    expect(await latest()).toMatchObject({ status: 'start-storage' })
  }
  expect(publish).not.toHaveBeenCalled()
  expect(book.read.snapshot().records).toHaveLength(0)
  ticket(root)
  await vi.advanceTimersByTimeAsync(1)
  expect(await latest()).toMatchObject({ status: 'done' })
  service.dispose()
  book.dispose()
})

it.each(['alt', 'neu'])('behält nach fehlenden Startbelegen den Ereignisabstand (Profil %s)', async (profile) => {
  const { file, book, service, ticket, latest, publish, target, withoutLastFinished } = await connected()
  ticket(root)
  await vi.advanceTimersByTimeAsync(1)
  expect((await latest())?.status).toBe('done')
  if (profile === 'alt') withoutLastFinished()
  // Auch wenn das Protokoll den erfolgreichen Lauf bereits verdrängt hat.
  for (let attempt = 0; attempt < 10; attempt++) {
    vi.spyOn(file, 'update').mockReturnValueOnce({ ok: false, reason: 'io' })
    await service.order(root, { kind: 'run', ...target })
    await vi.advanceTimersByTimeAsync(1)
    expect((await latest())?.status).toBe('start-storage')
  }
  ticket(root)
  await vi.advanceTimersByTimeAsync(1)
  expect(publish).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(60000)
  ticket(root)
  await vi.advanceTimersByTimeAsync(1)
  expect(publish).toHaveBeenCalledTimes(2)
  service.dispose()
  book.dispose()
})
