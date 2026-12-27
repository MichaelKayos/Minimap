/** Der Reiter „Autopiloten“ (workflows/76) gegen die echte Bibliothek: einrichten, schalten, ändern, entfernen. */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { useWorkflowRunsStore } from '@src/renderer/src/stores/workflow-runs'
import { useWorkflowsStore } from '@src/renderer/src/stores/workflows'
import type { AutopilotTemplate } from '@src/shared/workflows/autopilot-template'
import { useViewStore } from '@src/renderer/src/stores/view'
import { messagesFor } from '@src/shared/i18n'
import { run } from '@tests/support/autopilot-runs'
import { workflow } from '@tests/support/autopilot-world'
import { event, setup } from './autopilot-list.testutil'

const template: AutopilotTemplate = {
  id: 'pruefen',
  name: 'Prüfen',
  definition: workflow('Prüfen', { trigger: { kind: 'event', event: 'ticket.moved', where: { to: 'done' } } })
}

describe('Vorlagen', () => {
  it('ist mit zwei Klicks an; der Dialog zeigt vorher Auslöser und Rechte', async () => {
    const { wrapper, click, primary, state } = await setup([], async () => () => [template])
    await click(wrapper.get('[data-template=pruefen]'))
    expect(state.entries).toEqual([])
    expect(wrapper.get('[data-trigger=event]').text()).toContain('Ticket')
    expect(wrapper.get('dialog ul').text()).toBe('Dich um eine Entscheidung bitten')
    await click(primary())
    await vi.waitFor(() => expect(state.entries).toMatchObject([{ status: 'active' }]))
    await vi.waitFor(() => expect(wrapper.find('dialog').exists()).toBe(false))
    expect(wrapper.get('[data-autopilot^=workflow-]').text()).toContain('wartet')
    expect(wrapper.find('[data-template=pruefen]').exists()).toBe(false)
  })

  it('zeigt ohne Vorlagen keinen Abschnitt', async () => {
    const { wrapper } = await setup()
    expect(wrapper.text()).not.toContain('Vorlagen')
  })
})

it('der Schalter einer Zeile heißt in beiden Stellungen gleich', async () => {
  const { row, click, primary } = await setup([workflow('A', event('ticket.moved'))])
  const control = () => row('a').get('[role=switch]')
  expect([control().attributes('aria-label'), control().text()]).toEqual(['A', 'Aus'])
  await click(control())
  await click(primary())
  await vi.waitFor(() => expect(control().attributes('aria-checked')).toBe('true'))
  expect([control().attributes('aria-label'), control().text()]).toEqual(['A', 'An'])
})

describe('Mehrere Autopiloten', () => {
  const both = [workflow('A', event('ticket.moved')), workflow('B', event('ticket.created'))]

  it('zwei schalten unabhängig: Jeder Schalter ändert nur seinen', async () => {
    const { row, click, primary, state } = await setup(both)
    for (const id of ['a', 'b']) {
      await click(row(id).get('[role=switch]'))
      await click(primary())
      await vi.waitFor(() => expect(row(id).text()).toContain('wartet'))
    }
    const before = state.entries.find(({ id }) => id === 'b')
    await click(row('a').get('[role=switch]'))
    await vi.waitFor(() => expect(row('a').get('.status-word').text()).toBe('aus'))
    expect(row('b').get('.status-word').text()).toBe('wartet')
    expect(state.entries).toEqual([before])
  })

  it('Einschalten zeigt zuerst die Rechte und schaltet erst mit dem nächsten Klick', async () => {
    const { wrapper, row, click, state } = await setup(both)
    await click(row('a').get('[role=switch]'))
    expect(state.entries).toEqual([])
    expect(wrapper.get('dialog').text()).toContain('Darf ohne Rückfrage')
  })
})

it('richtet einen eigenen aus einem veröffentlichten Workflow ein; ein vergebener Name legt nichts an', async () => {
  const { wrapper, click, primary, items } = await setup([workflow('Freigabe')])
  await click(wrapper.get('[data-action=own-autopilot]'))
  expect(primary().attributes('disabled')).toBeDefined()
  // Der Grund steht als Wort neben dem Knopf; eine Meldung ist er nicht.
  const why = () => wrapper.find('#' + primary().attributes('aria-describedby'))
  expect(why().text()).toBe('Workflow fehlt')
  expect(wrapper.find('dialog [role=alert]').exists()).toBe(false)
  await wrapper.get('[data-field=workflow]').setValue('freigabe')
  expect(why().text()).toBe('Name fehlt')
  await vi.waitFor(() => expect(wrapper.get('dialog').text()).toContain('Dich um eine Entscheidung bitten'))
  await wrapper.get('[data-field=name]').setValue('Freigabe')
  await click(primary())
  await vi.waitFor(() => expect(wrapper.get('[role=alert]').text()).toBe('Name schon vergeben'))
  expect(await items()).toHaveLength(2)
  await wrapper.get('[data-field=name]').setValue('Eigener')
  await click(primary())
  await vi.waitFor(() => expect(wrapper.find('dialog').exists()).toBe(false))
  expect(wrapper.get('[data-autopilot^=workflow-]').text()).toContain('Eigener')
})

it('nennt ein Pflichtfeld, das das Ereignis nicht füllt, und schaltet so nicht ein', async () => {
  const source = { ...workflow('Bau'), settings: { startFields: [{ name: 'ziel', type: 'string', required: true }] } }
  const { wrapper, click, primary } = await setup([source])
  await click(wrapper.get('[data-action=own-autopilot]'))
  await wrapper.get('[data-field=name]').setValue('Neu')
  await wrapper.get('[data-field=workflow]').setValue('bau')
  await vi.waitFor(() => expect(wrapper.get('[role=alert]').text()).toBe('Ohne Wert aus dem Ereignis: ziel'))
  expect(primary().attributes('disabled')).toBeDefined()
  expect(primary().attributes('aria-describedby')).toBe(wrapper.get('dialog [role=alert]').attributes('id'))
  expect(wrapper.get('[data-input=ziel] option[value=to]').text()).toBe('Neue Spalte')
  // Offen, solange ein Pflichtfeld fehlt, und beim Zuordnen klappt nichts zu.
  const inputs = () => wrapper.get<HTMLDetailsElement>('details:has([data-input])').element.open
  expect(inputs()).toBe(true)
  await wrapper.get('[data-input=ziel]').setValue('to')
  expect(primary().attributes('disabled')).toBeUndefined()
  expect(inputs()).toBe(true)
})

it('zeigt eine neue Fassung als ausgesetzt; der Dialog zeigt die Rechte wieder, Entfernen nimmt ihn heraus', async () => {
  const { wrapper, row, click, primary, state, library, button } = await setup([workflow('A', event('ticket.moved'))])
  await click(row('a').get('[role=switch]'))
  await click(primary())
  await vi.waitFor(() => expect(row('a').text()).toContain('wartet'))
  const draft = await library.open({ file: 'A.bpmn' })
  if ('reason' in draft) throw new Error(draft.reason)
  await library.publish({ file: draft.file, revision: draft.revision, version: '2' })
  await useWorkflowsStore().refresh()
  await flushPromises()
  expect(row('a').text()).toContain('ausgesetzt · neue Fassung')
  expect(row('a').get('[role=switch]').attributes('aria-checked')).toBe('false')
  await click(row('a').get('button'))
  expect(wrapper.get('dialog').text()).toContain('Darf ohne Rückfrage')
  await click(primary())
  await vi.waitFor(() => expect(state.entries).toMatchObject([{ version: '2' }]))
  await click(row('a').get('button'))
  await click(button('Entfernen'))
  await vi.waitFor(() => expect(wrapper.find('[data-autopilot=a]').exists()).toBe(false))
  expect(state.entries).toEqual([])
})

it('nennt „Fertig, wenn“ mit kurzen Worten, nur wenn der Workflow Bedingungen hat (workflows/73)', async () => {
  const conditions = [{ kind: 'checks-passed' }, { kind: 'label', label: 'done' }]
  const completion = { kind: 'facts', pull: '{{start.pr}}', minutes: 60, conditions }
  const checked = {
    ...workflow('Pflege', {}, { kind: 'prompt', settings: { prompt: 'Prüfe', completion } }),
    settings: { startFields: [{ name: 'pr', type: 'string' }] }
  }
  const { wrapper, click } = await setup([checked, workflow('Freigabe')])
  await click(wrapper.get('[data-action=own-autopilot]'))
  await wrapper.get('[data-field=workflow]').setValue('pflege')
  const done = '[aria-labelledby=autopilot-done]'
  await vi.waitFor(() => expect(wrapper.find(done).exists()).toBe(true))
  expect(wrapper.get(done).get('h2').text()).toBe('Fertig, wenn')
  expect(wrapper.findAll(done + ' li').map((item) => item.text())).toEqual(['CI grün', 'Label „done“'])
  await wrapper.get('[data-field=workflow]').setValue('freigabe')
  await vi.waitFor(() => expect(wrapper.get('dialog').text()).toContain('Dich um eine Entscheidung bitten'))
  expect(wrapper.find(done).exists()).toBe(false)
})

it('„Gleichzeitig“ ist 1, lässt sich einstellen und bleibt beim nächsten Öffnen (workflows/74)', async () => {
  const { wrapper, row, click, primary, state } = await setup([workflow('A', event('ticket.moved'))])
  await click(row('a').get('[role=switch]'))
  const field = () => wrapper.get<HTMLSelectElement>('[data-field=parallel]')
  expect(field().element.value).toBe('1')
  expect(field().element.tagName).toBe('SELECT')
  expect(
    field()
      .findAll('option')
      .map((option) => option.text())
  ).toEqual(Array.from({ length: 10 }, (_, index) => String(index + 1)))
  await field().setValue('3')
  await click(primary())
  await vi.waitFor(() => expect(state.entries).toMatchObject([{ status: 'active', parallel: 3 }]))
  await vi.waitFor(() => expect(wrapper.find('dialog').exists()).toBe(false))
  await click(row('a').get('button'))
  expect(field().element.value).toBe('3')
})

it('führt ohne veröffentlichten Workflow zu den Definitionen', async () => {
  const { wrapper, click, primary } = await setup()
  await click(wrapper.get('[data-action=own-autopilot]'))
  expect(wrapper.find('[data-field=workflow]').exists()).toBe(false)
  expect(wrapper.get('#' + primary().attributes('aria-describedby')).text()).toBe('Kein veröffentlichter Workflow')
  await click(wrapper.get('[data-action=definitions]'))
  expect(wrapper.emitted('definitions')).toHaveLength(1)
})

it('nennt bei „braucht dich“ den Grund und öffnet den Lauf; wartende Ereignisse stehen als Zahl da (workflows/74)', async () => {
  const { api, wrapper, row, click, primary, state } = await setup([workflow('A', event('ticket.moved'))])
  await click(row('a').get('[role=switch]'))
  await click(primary())
  await vi.waitFor(() => expect(row('a').text()).toContain('wartet'))
  expect(row('a').find('[aria-label="Lauf von A öffnen"]').exists()).toBe(false)
  state.entries = state.entries.map((entry) => ({ ...entry, queued: 2 }))
  const item = run('a', 'blocked', 1)
  const checkpoints = item.run.checkpoints.map((point) => ({ ...point, blockedBy: 'worktree-changed' as const }))
  // Am Schema vorbei: Die Zeile braucht nur Zustand und Grund, kein vollständiges Journal.
  api.workflowRuns.list.mockResolvedValue({ items: [{ ...item, run: { ...item.run, checkpoints } }] })
  const runs = useWorkflowRunsStore()
  await Promise.all([runs.refresh(), runs.loadTriggers()])
  await vi.waitFor(() => expect(row('a').get('.status-word').text()).toBe('braucht dich'))
  expect(row('a').get('button.open').text()).toContain(messagesFor('de').workflows.monitor.errors['worktree-changed'])
  expect(row('a').get('button.open').text()).toContain('2 im Stapel')
  const navigate = vi.spyOn(useViewStore(), 'navigate').mockResolvedValue(true)
  await row('a').get('[aria-label="Lauf von A öffnen"]').trigger('click')
  expect(navigate).toHaveBeenCalledWith({ type: 'workflows', run: 'r1' })
  expect(wrapper.find('dialog').exists()).toBe(false)
})
