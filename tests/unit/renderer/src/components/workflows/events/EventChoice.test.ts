import { nextTick } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import EventChoice from '@src/renderer/src/components/workflows/events/EventChoice.vue'
import type { ProjectChoices, Where } from '@src/renderer/src/workflows/event-names'

const project: ProjectChoices = {
  columns: [
    { value: 'build', label: 'Bauen' },
    { value: 'verify', label: 'Nachprüfen' }
  ],
  labels: [{ value: 'ready-for-dev', label: 'ready-for-dev' }]
}
const open = (event: string, where: Where = {}) =>
  mountWithApp(EventChoice, { props: { caption: 'Startet bei', event, where, project }, attach: true }).wrapper
const optionsOf = (wrapper: ReturnType<typeof open>, field: string) =>
  wrapper
    .get(`[data-where=${field}]`)
    .findAll('option')
    .map((option) => option.text())

describe('Ereignis mit der Tastatur wählen', () => {
  async function picking(event: string) {
    const wrapper = open(event)
    await wrapper.get('[data-trigger=event]').trigger('click')
    const search = wrapper.get('[role=combobox]')
    const active = () => wrapper.get(`[id="${search.attributes('aria-activedescendant') ?? ''}"]`)
    return { wrapper, search, active }
  }

  it('beginnt im Suchfeld beim gewählten Ereignis, das die Liste als gewählt nennt', async () => {
    const { wrapper, search, active } = await picking('ticket.moved')
    expect(document.activeElement).toBe(search.element)
    expect(wrapper.get(`[id="${search.attributes('aria-controls') ?? ''}"]`).attributes('role')).toBe('listbox')
    expect(active().attributes()).toMatchObject({
      role: 'option',
      'aria-selected': 'true',
      'data-event': 'ticket.moved'
    })
    expect(wrapper.findAll('[role=option][aria-selected=true]')).toHaveLength(1)
  })

  it('sucht, geht mit den Pfeilen durch die Treffer, wählt mit Enter und gibt den Fokus zurück', async () => {
    const { wrapper, search, active } = await picking('git.head-moved')
    await search.setValue('ticket')
    const first = active().attributes('data-event')
    await search.trigger('keydown', { key: 'ArrowDown' })
    const second = active().attributes('data-event')
    expect(second).not.toBe(first)
    await search.trigger('keydown', { key: 'ArrowUp' })
    expect(active().attributes('data-event')).toBe(first)
    await search.trigger('keydown', { key: 'ArrowDown' })
    await search.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('choose')).toEqual([[second]])
    expect(wrapper.find('[role=listbox]').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('[data-trigger=event]').element)
  })

  it('schließt mit Esc nur die Liste, nicht den Dialog darum', async () => {
    const { wrapper, search } = await picking('ticket.moved')
    const outside = vi.fn()
    document.body.addEventListener('keydown', outside)
    const key = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    search.element.dispatchEvent(key)
    await nextTick()
    document.body.removeEventListener('keydown', outside)
    // Ohne `preventDefault` schlösse der Browser den `<dialog>`.
    expect(key.defaultPrevented).toBe(true)
    expect(outside).not.toHaveBeenCalled()
    expect(wrapper.find('[role=listbox]').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('[data-trigger=event]').element)
    expect(wrapper.emitted()).not.toHaveProperty('choose')
  })

  it('sagt „Kein Treffer“ und wählt dann mit Enter nichts', async () => {
    const { wrapper, search } = await picking('ticket.moved')
    await search.setValue('gibt es nicht')
    expect(wrapper.get('[role=status]').text()).toBe('Kein Treffer')
    expect(search.attributes('aria-activedescendant')).toBeUndefined()
    await search.trigger('keydown', { key: 'ArrowDown' })
    await search.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted()).not.toHaveProperty('choose')
  })

  it('lässt den Filter stehen, wenn dasselbe Ereignis noch einmal gewählt wird', async () => {
    const { wrapper } = await picking('ticket.moved')
    await wrapper.get('[data-event="ticket.moved"]').trigger('click')
    expect(wrapper.find('[role=listbox]').exists()).toBe(false)
    expect(wrapper.emitted()).not.toHaveProperty('choose')
  })
})

describe('Filter des Ereignisses', () => {
  it('gibt festen Werten und Spalten des Projekts eine Auswahl', async () => {
    const wrapper = open('ticket.moved', { ticket: { prefix: '.scratch/' }, to: 'build' })
    expect(wrapper.get('[data-trigger=event]').text()).toBe(
      'Ticket · Spalte gewechselt · Ticket: Beginnt mit „.scratch/“ · Neue Spalte: Bauen'
    )
    expect(optionsOf(wrapper, 'to')).toEqual(['Beliebig', 'Bauen', 'Nachprüfen'])
    await wrapper.get('[data-where=to]').setValue('verify')
    expect(wrapper.emitted('filter')).toEqual([[{ ticket: { prefix: '.scratch/' }, to: 'verify' }]])
    await wrapper.setProps({ event: 'workflow.run-waiting', where: {} })
    expect(optionsOf(wrapper, 'limit')).toEqual(['Beliebig', 'Schritte', 'Budget'])
  })

  it('schlägt die Labels des Projekts vor und nimmt auch ein anderes', async () => {
    const wrapper = open('pull-requests.label-added')
    const input = wrapper.get('[data-where=label]')
    const list = wrapper.get(`[id="${input.attributes('list') ?? ''}"]`)
    expect(list.findAll('option').map((option) => option.attributes('value'))).toEqual(['ready-for-dev'])
    await input.setValue('neu')
    expect(wrapper.emitted('filter')).toEqual([[{ label: 'neu' }]])
  })

  // Sonst ginge ein Autopilot ohne den getippten Filter an, also für alle Pull Requests.
  it('behält getippten Text, wenn die Ansicht vor dem Verlassen des Felds neu zeichnet', async () => {
    const wrapper = open('pull-requests.label-added', { label: 'ready-for-dev' })
    const input = wrapper.get<HTMLInputElement>('[data-where=branch]')
    input.element.value = 'docs/a'
    await input.trigger('input')
    await wrapper.setProps({ project: { columns: [], labels: [{ value: 'neu', label: 'neu' }] } })
    expect(input.element.value).toBe('docs/a')
    await input.trigger('change')
    expect(wrapper.emitted('filter')).toEqual([[{ label: 'ready-for-dev', branch: 'docs/a' }]])
    await wrapper.setProps({ where: { label: 'ready-for-dev', branch: 'main' } })
    expect(input.element.value).toBe('main')
  })

  it('zeigt gesetzte Felder und die mit bekannten Werten, die übrigen erst unter „Weitere Filter“', async () => {
    const wrapper = open('pull-requests.label-added', { branch: 'feature/a' })
    const names = (selector: string) => wrapper.findAll(selector).map((field) => field.attributes('data-where'))
    const more = names('details [data-where]')
    expect(wrapper.get('summary').text()).toBe('Weitere Filter')
    expect(wrapper.get('details').attributes()).not.toHaveProperty('open')
    expect(names('[data-where]').filter((name) => !more.includes(name))).toEqual(['branch', 'label'])
    // Ein Feld bleibt, wo es steht, wenn es einen Wert bekommt.
    await wrapper.setProps({ where: { branch: 'feature/a', base: 'main' } })
    expect(names('details [data-where]')).toEqual(more)
    await wrapper.setProps({ event: 'pull-requests.merged', where: { base: 'main' } })
    expect(names('details [data-where]')).not.toContain('base')
  })

  it('meldet nichts, solange ein Wert bleibt, den die Auswahl nicht ausdrücken kann', async () => {
    const wrapper = open('files.changed', { folder: { prefix: 'src' } })
    const select = wrapper.get<HTMLSelectElement>('[data-where=folder]')
    expect(select.element.selectedOptions[0]?.text).toBe('Beginnt mit „src“')
    await select.trigger('change')
    expect(wrapper.emitted()).not.toHaveProperty('filter')
    await select.setValue('')
    expect(wrapper.emitted('filter')).toEqual([[undefined]])
  })
})
