import { describe, expect, it } from 'vitest'
import type { SessionTemplate } from '@src/shared/workflow/templates'
import AutopilotTemplatePick from '@src/renderer/src/components/dialogs/AutopilotTemplatePick.vue'
import { mountWithApp } from '@tests/unit/mount'

const template = (id: string, origin: SessionTemplate['origin']): SessionTemplate => ({
  id,
  origin,
  name: id.toUpperCase(),
  description: '',
  entries: ['auto-ticket'],
  defaults: [],
  prompt: ''
})

const groups = [
  { origin: 'repo' as const, list: [template('eigene', 'repo')] },
  { origin: 'builtin' as const, list: [template('standard', 'builtin')] }
]

describe('Auswahl der Vorlage im Reiter „Einstellungen“', () => {
  it('gruppiert nach Herkunft und meldet die Wahl', async () => {
    const { wrapper } = mountWithApp(AutopilotTemplatePick, {
      props: { entry: 'auto-ticket', caption: 'Aufgabe', value: 'standard', groups }
    })
    expect(wrapper.get('.caption').text()).toBe('Aufgabe')
    expect(wrapper.findAll('optgroup').map((one) => one.attributes('label'))).toEqual(['Repo', 'Vorgabe'])
    expect((wrapper.get('select').element as HTMLSelectElement).value).toBe('standard')
    await wrapper.get('select').setValue('eigene')
    expect(wrapper.emitted('change')?.[0]).toEqual(['eigene'])
  })

  it('ohne Ablehnung weder Wort noch ungültig', () => {
    const { wrapper } = mountWithApp(AutopilotTemplatePick, {
      props: { entry: 'auto-ticket', caption: 'Aufgabe', value: 'standard', groups }
    })
    expect(wrapper.find('.template-refused').exists()).toBe(false)
    expect(wrapper.get('select').attributes('aria-invalid')).toBeUndefined()
  })

  it('mit Ablehnung das Wort darunter, an der Auswahl beschrieben (Q76)', () => {
    const { wrapper } = mountWithApp(AutopilotTemplatePick, {
      props: { entry: 'auto-bug-ticket', caption: 'Bug', value: 'standard', groups, refusal: 'bleibt in Ready' }
    })
    const select = wrapper.get('select.template-auto-bug-ticket')
    expect(select.attributes('aria-invalid')).toBe('true')
    expect(wrapper.get(`#${select.attributes('aria-describedby')}`).text()).toBe('bleibt in Ready')
  })
})
