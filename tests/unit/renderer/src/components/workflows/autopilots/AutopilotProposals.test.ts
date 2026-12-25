/** Der Vorschlag eines Agenten in der Ansicht „Autopiloten“ (workflows/78): prüfen, einschalten, verwerfen. */
import { expect, it, vi } from 'vitest'
import { workflowRuns } from '@src/shared/contract/workflow-runs'
import type { AutopilotTemplate } from '@src/shared/workflows/autopilot-template'
import type { AutopilotProposal } from '@src/shared/workflows/autopilots/proposal'
import { workflow } from '@tests/support/autopilot-world'
import { setup } from './autopilot-list.testutil'

const template: AutopilotTemplate = {
  id: 'pruefen',
  name: 'Prüfen',
  definition: workflow('Prüfen', { trigger: { kind: 'event', event: 'ticket.created' } })
}
const proposal: AutopilotProposal = {
  id: 'proposal-1',
  revision: 1,
  name: 'Abnahme',
  source: { kind: 'template', id: 'pruefen' },
  trigger: { kind: 'event', event: 'ticket.moved', where: { to: 'done' } },
  parallel: 2,
  proposer: 'Codex'
}
const newer = { ...proposal, revision: 2, name: 'Anders', parallel: 9 }
const mounted = (...open: AutopilotProposal[]) =>
  setup([workflow('Bau')], async () => () => [template], undefined, open)

it('steht mit dem Namen des Agenten und „Prüfen“ in der Liste, ohne Schalter', async () => {
  const { wrapper } = await mounted(proposal)
  const row = wrapper.get('[data-proposal=proposal-1]')
  expect(row.get('.status-word').text()).toBe('Vorschlag von Codex')
  expect(row.text()).toContain('Abnahme')
  expect(row.findAll('button').at(-1)?.text()).toBe('Prüfen')
  expect(row.find('[role=switch]').exists()).toBe(false)
})

it('erscheint und verschwindet ohne Neuladen', async () => {
  const { wrapper, agentSets } = await mounted()
  expect(wrapper.find('[data-proposal]').exists()).toBe(false)
  await agentSets([proposal])
  expect(wrapper.find('[data-proposal=proposal-1]').exists()).toBe(true)
  await agentSets([])
  expect(wrapper.find('[data-proposal]').exists()).toBe(false)
})

it('zeigt im Dialog seine Felder und die echten Rechte; erst „Einschalten“ richtet ihn ein', async () => {
  const { wrapper, click, primary, button, state, proposals } = await mounted(proposal)
  await click(button('Prüfen'))
  await vi.waitFor(() => expect(wrapper.get('dialog ul').text()).toBe('Dich um eine Entscheidung bitten'))
  expect(wrapper.get('dialog header').text()).toContain('Vorschlag von Codex')
  expect(wrapper.get<HTMLInputElement>('[data-field=name]').element.value).toBe('Abnahme')
  expect(wrapper.get<HTMLInputElement>('[data-field=parallel]').element.value).toBe('2')
  expect(wrapper.findAll('dialog button.primary')).toHaveLength(1)
  expect(state.entries).toEqual([])
  await click(primary())
  await vi.waitFor(() => expect(wrapper.find('dialog').exists()).toBe(false))
  expect(state.entries).toMatchObject([{ status: 'active', parallel: 2 }])
  expect(proposals.open).toEqual([])
  expect(wrapper.find('[data-proposal]').exists()).toBe(false)
  expect(wrapper.get('[data-autopilot^=workflow-]').text()).toContain('Abnahme')
})

it('nimmt auch einen veröffentlichten Workflow als Quelle', async () => {
  const { wrapper, click, button, primary } = await mounted({ ...proposal, source: { kind: 'workflow', id: 'bau' } })
  await click(button('Prüfen'))
  await vi.waitFor(() => expect(primary().attributes('disabled')).toBeUndefined())
  expect(wrapper.get<HTMLSelectElement>('[data-field=workflow]').element.value).toBe('bau')
})

it('„Verwerfen“ steht statt „Entfernen“ und richtet nichts ein', async () => {
  const { wrapper, click, button, state, proposals, items } = await mounted(proposal)
  await click(button('Prüfen'))
  expect(wrapper.get('dialog').text()).not.toContain('Entfernen')
  await click(button('Verwerfen'))
  await vi.waitFor(() => expect(wrapper.find('dialog').exists()).toBe(false))
  expect([state.entries, proposals.open]).toEqual([[], []])
  expect((await items()).map(({ id }) => id)).not.toContain('abnahme')
})

it.each([
  ['geändert', [newer]],
  ['zurückgezogen', []]
])('wird er bei offenem Dialog %s, schaltet niemand still etwas anderes ein', async (word, open) => {
  const { wrapper, click, button, primary, agentSets, state } = await mounted(proposal)
  await click(button('Prüfen'))
  await vi.waitFor(() => expect(primary().attributes('disabled')).toBeUndefined())
  await agentSets(open)
  expect(wrapper.get('[role=alert]').text()).toBe('Der Vorschlag wurde ' + word)
  expect(primary().attributes('disabled')).toBeDefined()
  expect(button('Verwerfen').attributes('disabled')).toBeDefined()
  expect(wrapper.get<HTMLInputElement>('[data-field=name]').element.value).toBe('Abnahme')
  expect(state.entries).toEqual([])
})

it('kommt die Änderung während des Einschaltens, gilt das Gezeigte, und die neue Fassung bleibt offen', async () => {
  const { wrapper, api, click, button, primary, state, ports, proposals, agentSets } = await mounted(proposal)
  api.answer(workflowRuns.activate, async (input) => {
    await agentSets([newer])
    return ports.workflowRuns.activate(input)
  })
  await click(button('Prüfen'))
  await vi.waitFor(() => expect(primary().attributes('disabled')).toBeUndefined())
  await click(primary())
  await vi.waitFor(() => expect(wrapper.find('dialog').exists()).toBe(false))
  expect(state.entries).toMatchObject([{ parallel: 2 }])
  expect(proposals.open).toEqual([newer])
})

it('zeigt HTML im Namen als Text', async () => {
  const html = '<img src=x onerror=alert(1)>'
  const { wrapper, click, button } = await mounted({ ...proposal, name: html, proposer: '<b>Codex</b>' })
  await click(button('Prüfen'))
  expect(wrapper.find('img, b').exists()).toBe(false)
  expect(wrapper.get('[data-proposal]').text()).toContain(html)
  expect(wrapper.get('dialog header').text()).toContain('Vorschlag von <b>Codex</b>')
})

it('sagt, dass der vorgeschlagene Workflow keine veröffentlichte Fassung mehr hat', async () => {
  const { wrapper, click, primary, button } = await mounted({ ...proposal, source: { kind: 'workflow', id: 'weg' } })
  await click(button('Prüfen'))
  await vi.waitFor(() => expect(wrapper.get('dialog [role=alert]').text()).toBe('Keine veröffentlichte Fassung'))
  expect(primary().attributes('disabled')).toBeDefined()
})
