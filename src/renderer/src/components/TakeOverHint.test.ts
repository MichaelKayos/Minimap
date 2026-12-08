import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '../../../../tests/unit/mount'
import TakeOverHint from './TakeOverHint.vue'

afterEach(() => {
  vi.restoreAllMocks()
})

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

  it('kopiert `/bg` und sagt es', async () => {
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    const { wrapper } = mountWithApp(TakeOverHint, { attach: true })
    await wrapper.get('.command button').trigger('click')
    await flushPromises()
    expect(writeText).toHaveBeenCalledWith('/bg')
    const status = wrapper.get('.copy-status')
    expect(status.attributes('role')).toBe('status')
    expect(status.text()).toBe('Befehl kopiert.')
    expect(status.classes()).not.toContain('failed')
    wrapper.unmount()
  })

  it('sagt, wenn das Kopieren scheitert', async () => {
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('verweigert'))
    const { wrapper } = mountWithApp(TakeOverHint, { attach: true })
    await wrapper.get('.command button').trigger('click')
    await flushPromises()
    const status = wrapper.get('.copy-status')
    expect(status.classes()).toContain('failed')
    expect(status.text()).toBe('Befehl konnte nicht kopiert werden. Du kannst ihn markieren und kopieren.')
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
