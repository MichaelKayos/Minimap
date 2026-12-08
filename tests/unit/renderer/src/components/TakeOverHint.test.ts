import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../mount'
import TakeOverHint from '../../../../../src/renderer/src/components/TakeOverHint.vue'

describe('TakeOverHint', () => {
  it('öffnet sich modal und erklärt den Befehl', () => {
    const { wrapper } = mountWithApp(TakeOverHint, { attach: true })
    const dialog = wrapper.get('dialog').element as HTMLDialogElement
    expect(dialog.open).toBe(true)
    expect(wrapper.get('dialog').attributes('aria-labelledby')).toBe('take-over-title')
    expect(wrapper.get('#take-over-title').text()).toBe('Session übernehmen')
    expect(wrapper.get('.instructions').text()).toContain('Tippe im anderen Terminal /bg ein oder drücke dort ← bei leerer Eingabe.')
    expect(wrapper.get('.command button').attributes('autofocus')).toBeDefined()
    expect(wrapper.find('.copy-status').exists()).toBe(false)
    wrapper.unmount()
  })

  it('kopiert `/bg` über den Vertrag und sagt es', async () => {
    const { wrapper, api } = mountWithApp(TakeOverHint, { attach: true })
    await wrapper.get('.command button').trigger('click')
    expect(api.clipboard.writeText).toHaveBeenCalledWith('/bg')
    const status = wrapper.get('.copy-status')
    expect(status.attributes('role')).toBe('status')
    expect(status.text()).toBe('Befehl kopiert.')
    wrapper.unmount()
  })

  it('Abbrechen, ✕ und Esc melden `cancel`', async () => {
    const { wrapper } = mountWithApp(TakeOverHint, { attach: true })
    await wrapper.get('button.close').trigger('click')
    await wrapper.get('.actions button').trigger('click')
    const cancel = new Event('cancel', { cancelable: true })
    wrapper.get('dialog').element.dispatchEvent(cancel)
    expect(cancel.defaultPrevented).toBe(true)
    expect(wrapper.emitted('cancel')).toHaveLength(3)
    wrapper.unmount()
  })
})
