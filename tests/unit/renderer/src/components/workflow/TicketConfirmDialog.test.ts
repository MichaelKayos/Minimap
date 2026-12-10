import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import TicketConfirmDialog from '../../../../../../src/renderer/src/components/workflow/TicketConfirmDialog.vue'

function mountConfirm() {
  return mountWithApp(TicketConfirmDialog, {
    props: {
      title: '#02 archivieren?',
      text: 'Das Ticket wandert ins Archiv.',
      confirm: 'Archivieren',
      icon: 'archive'
    },
    attach: true
  })
}

describe('TicketConfirmDialog', () => {
  it('zeigt Frage, Text und beide Knöpfe', () => {
    const { wrapper } = mountConfirm()
    expect(wrapper.get('h1').text()).toBe('#02 archivieren?')
    expect(wrapper.get('.ticket-confirm-text').text()).toBe('Das Ticket wandert ins Archiv.')
    expect(wrapper.get('button[type="submit"]').text()).toBe('Archivieren')
    expect(wrapper.get('button[type="submit"]').attributes('autofocus')).toBeDefined()
    expect(wrapper.get('button.quiet:not(.close)').text()).toBe('Abbrechen Esc')
    wrapper.unmount()
  })

  it('bestätigt über das Abschicken (auch Strg+Enter)', async () => {
    const { wrapper } = mountConfirm()
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('confirm')).toHaveLength(1)
    expect(wrapper.emitted('close')).toBeUndefined()
    wrapper.unmount()
  })

  it('lässt mit „Abbrechen“ und mit Esc alles, wie es ist', async () => {
    const { wrapper } = mountConfirm()
    await wrapper.get('button.quiet:not(.close)').trigger('click')
    const cancel = new Event('cancel', { cancelable: true })
    wrapper.get('dialog').element.dispatchEvent(cancel)
    expect(cancel.defaultPrevented).toBe(true)
    expect(wrapper.emitted('close')).toHaveLength(2)
    expect(wrapper.emitted('confirm')).toBeUndefined()
    wrapper.unmount()
  })
})
