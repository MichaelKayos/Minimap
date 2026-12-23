import { expect, it, vi } from 'vitest'
import { absolutePath, eventIdOf } from '@src/shared/brands'
import { contract } from '@src/shared/contract'
import { createApi } from '@src/shared/contract/client'
import { observeTicketFacts } from '@src/main/page/ecs-events'
import { createFakeTransport } from '@tests/support/fake-transport'

const root = absolutePath('/projekt')
function example() {
  const fake = createFakeTransport()
  fake.answer(contract.events.subscribe, () => ({ refused: [] }))
  const changed = vi.fn()
  let active = true
  const watch = observeTicketFacts(createApi(fake.transport).events, root, () => active, changed)
  const created = (n: number, environment: string = root, boot = 'boot') =>
    fake.emitChannel('ticket.created', {
      name: 'ticket.created',
      id: eventIdOf(boot, n),
      at: 1,
      payload: { environment, ticket: '.scratch/board/issues/12-login.md' }
    })
  return {
    watch,
    fake,
    changed,
    created,
    revoke: () => {
      active = false
    }
  }
}

it('liest pro neuer Tatsache einmal und ignoriert fremde, doppelte und verspätete Meldungen', () => {
  const { watch, created, changed } = example()
  created(1, '/anderes')
  created(2)
  created(2)
  created(1)
  created(8, root, 'alt')
  created(4)
  watch.dispose()
  created(5)
  expect(changed.mock.calls).toEqual([['live'], ['live']])
})
it('fordert bei einer Lücke den Quellstand an und verwirft eine Antwort nach Entzug', async () => {
  const { watch, fake, changed, revoke } = example()
  fake.answerChannel('events.since', () => ({ reason: 'expired' }))
  const cursor = eventIdOf('boot', 1)
  await watch.recover(cursor)
  const reading = watch.recover(cursor)
  revoke()
  await reading
  await watch.recover(cursor)
  expect(changed.mock.calls).toEqual([['expired']])
  watch.dispose()
})
it('liest für eine Wiedergabe nur den Zustand und erhält keinen Befehlseingang', async () => {
  const { watch, fake, changed } = example()
  fake.answerChannel('events.since', () => ({
    events: [
      {
        name: 'ticket.created',
        id: eventIdOf('boot', 2),
        at: 1,
        payload: { environment: root, ticket: '.scratch/board/issues/12-login.md' }
      }
    ],
    more: false
  }))
  await watch.recover(eventIdOf('boot', 1))
  expect(changed.mock.calls).toEqual([['replay']])
  expect(Object.keys(watch)).toEqual(['dispose', 'recover'])
  watch.dispose()
})
