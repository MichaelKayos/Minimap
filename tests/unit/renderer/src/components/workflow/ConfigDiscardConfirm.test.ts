import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import ConfigDiscardConfirm from '../../../../../../src/renderer/src/components/workflow/ConfigDiscardConfirm.vue'

describe('ConfigDiscardConfirm', () => {
  it('fragt als Hinweis und bietet „Weiter bearbeiten“ und „Verwerfen“ an', () => {
    const { wrapper } = mountWithApp(ConfigDiscardConfirm, { attach: true })
    expect(wrapper.get('.discard-question').text()).toBe('Änderungen verwerfen?')
    expect(wrapper.get('.discard-question').attributes('role')).toBe('alert')
    expect(wrapper.findAll('button').map((b) => [b.text(), b.classes().includes('danger')])).toEqual([
      ['Weiter bearbeiten', false],
      ['Verwerfen', true]
    ])
    wrapper.unmount()
  })

  it('gibt den Fokus „Weiter bearbeiten“, der ungefährlichen Antwort', () => {
    const { wrapper } = mountWithApp(ConfigDiscardConfirm, { attach: true })
    expect(document.activeElement).toBe(wrapper.findAll('button')[0]!.element)
    wrapper.unmount()
  })

  it('meldet die Wahl', async () => {
    const { wrapper } = mountWithApp(ConfigDiscardConfirm, { attach: true })
    await wrapper.findAll('button')[0]!.trigger('click')
    await wrapper.findAll('button')[1]!.trigger('click')
    expect(wrapper.emitted('keep')).toHaveLength(1)
    expect(wrapper.emitted('discard')).toHaveLength(1)
    wrapper.unmount()
  })
})
