/** Die Zeile „GitHub“ über den Autopiloten (workflows/76); sie gehört zur Erweiterung „Pull Requests“. */
import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { pullRequests } from '@src/shared/contract/pull-requests'
import type { PrWatchState } from '@src/shared/pull-request-watch'
import { workflow } from '@tests/support/autopilot-world'
import { event, setup } from './autopilot-list.testutil'

it('zeigt GitHub nur, solange ein eingeschalteter Autopilot auf Pull Requests hört, und liest auf Klick', async () => {
  const { api, wrapper, row, click, primary } = await setup([workflow('A', event('pull-requests.merged'))])
  const read = vi.fn<() => { value: PrWatchState } | Promise<{ value: PrWatchState }>>(() => ({
    value: { on: true, at: Date.now() }
  }))
  api.answer(pullRequests.readNow, read)
  api.emit('pullRequests.watchChanged', { on: true, at: null, reason: 'signed-out' })
  await flushPromises()
  expect(wrapper.text()).not.toContain('GitHub')
  await click(row('a').get('[role=switch]'))
  await click(primary())
  await vi.waitFor(() => expect(wrapper.get('.github').text()).toBe('GitHub · nicht angemeldet'))
  expect(wrapper.get('.github [role=status]').text()).toBe('· nicht angemeldet')
  await click(wrapper.get('[aria-label="GitHub abgleichen"]'))
  expect(read).toHaveBeenCalledTimes(1)
  let answer = (_: { value: PrWatchState }) => {}
  read.mockImplementation(() => new Promise((done) => (answer = done)))
  const button = wrapper.get('[aria-label="GitHub abgleichen"]')
  await click(button)
  // Gesperrt verlöre er den Fokus.
  expect(button.attributes()).toMatchObject({ 'aria-disabled': 'true' })
  expect(button.attributes('disabled')).toBeUndefined()
  await click(button)
  expect(read).toHaveBeenCalledTimes(2)
  answer({ value: { on: true, at: Date.now() } })
  await flushPromises()
  expect(button.attributes('aria-disabled')).toBeUndefined()
  expect(wrapper.get('.github').text()).toBe('GitHub · eben gelesen')
  // Nur ein Fehler wird angesagt, nicht jede neue Lesezeit.
  expect(wrapper.get('.github [role=status]').text()).toBe('')
})
