/** „Starts am Tag“ und „Vorhandene aufnehmen“ im Dialog eines Autopiloten an Pull Requests (workflows/86). */
import { expect, it, vi } from 'vitest'
import type { AutopilotTemplate } from '@src/shared/workflows/autopilot-template'
import type { AutopilotProposal } from '@src/shared/workflows/autopilots/proposal'
import { workflow } from '@tests/support/autopilot-world'
import { event, setup } from './autopilot-list.testutil'

const starts = '[data-field=starts-per-day]'
const existing = 'dialog [role=switch]'
const own = (name: string) => setup([workflow('Bau', event(name))])

async function opened(name: string) {
  const context = await own(name)
  await context.click(context.row('bau').get('[role=switch]'))
  await vi.waitFor(() => expect(context.primary().attributes('disabled')).toBeUndefined())
  return context
}

it('schaltet ohne weiteren Klick mit 20 Starts und ohne vorhandene ein', async () => {
  const { wrapper, click, primary, api } = await opened('pull-requests.label-added')
  expect(wrapper.get<HTMLInputElement>(starts).element.value).toBe('20')
  expect(wrapper.get(existing).attributes('aria-checked')).toBe('false')
  await click(primary())
  expect(api.workflowRuns.activate).toHaveBeenCalledWith(expect.objectContaining({ startsPerDay: 20, existing: false }))
})

it('nimmt Zahl und Schalter mit; eine Zahl außerhalb des Bereichs sperrt den Knopf mit einem Wort', async () => {
  const { wrapper, click, primary, state } = await opened('pull-requests.opened')
  await wrapper.get(starts).setValue('101')
  expect(primary().attributes('disabled')).toBeDefined()
  expect(wrapper.get(starts).attributes('aria-invalid')).toBe('true')
  expect(wrapper.get('.starts').text()).toContain('1 bis 100')
  await wrapper.get(starts).setValue('40')
  await wrapper.get(existing).trigger('click')
  await click(primary())
  await vi.waitFor(() => expect(state.entries).toMatchObject([{ startsPerDay: 40, existing: true }]))
})

it('zeigt den Schalter nicht, wo der Stand nicht reicht, und beides nicht ohne Pull Request', async () => {
  const merged = await opened('pull-requests.merged')
  expect(merged.wrapper.find(starts).exists()).toBe(true)
  expect(merged.wrapper.find(existing).exists()).toBe(false)
  const moved = await opened('ticket.moved')
  expect(moved.wrapper.find(starts).exists()).toBe(false)
  expect(moved.wrapper.find(existing).exists()).toBe(false)
  await moved.click(moved.primary())
  const [input] = vi.mocked(moved.api.workflowRuns.activate).mock.calls[0] ?? []
  expect(input).not.toHaveProperty('startsPerDay')
  expect(input).not.toHaveProperty('existing')
})

it('zeigt vor dem Einschalten, was ein Agent vorschlägt', async () => {
  const trigger = { kind: 'event', event: 'pull-requests.opened' } as const
  const template: AutopilotTemplate = { id: 'pruefen', name: 'Prüfen', definition: workflow('Prüfen', { trigger }) }
  const proposal: AutopilotProposal = {
    ...{ id: 'proposal-1', revision: 1, name: 'Abnahme', source: { kind: 'template', id: 'pruefen' }, trigger },
    ...{ parallel: 1, startsPerDay: 80, existing: true, proposer: 'Codex' }
  }
  const { wrapper, click, button, state } = await setup([], async () => () => [template], undefined, [proposal])
  await click(button('Prüfen'))
  await vi.waitFor(() => expect(wrapper.find(starts).exists()).toBe(true))
  expect(wrapper.get<HTMLInputElement>(starts).element.value).toBe('80')
  expect(wrapper.get(existing).attributes('aria-checked')).toBe('true')
  expect(state.entries).toEqual([])
})
