import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import ConfirmDialog from '@src/renderer/src/components/dialogs/ConfirmDialog.vue'
import ModalDialog from '@src/renderer/src/components/ui/ModalDialog.vue'
import type { ConfirmQuestion } from '@src/renderer/src/stores/dialogs'

const stop: ConfirmQuestion = {
  title: 'Session „Alpha“ beenden?',
  body: 'Die Unterhaltung bleibt erhalten.',
  action: 'Beenden',
  destructive: true,
  name: 'stop-question'
}

function mountQuestion(question: ConfirmQuestion = stop) {
  const onAnswer = vi.fn()
  const mounted = mountWithApp(ConfirmDialog, { props: { question, onAnswer }, attach: true })
  const answers = () => onAnswer.mock.calls
  return { ...mounted, answers }
}

describe('ConfirmDialog (app-rahmen/52)', () => {
  it('wählt beim Verlassen von Studio das Verwerfen genau einmal und lehnt erneutes Speichern ab', async () => {
    const choose = vi.fn()
    const { wrapper, answers } = mountQuestion({
      ...stop,
      name: 'studio-draft-leave',
      action: 'Erneut sichern',
      alternative: { label: 'Entwurf verwerfen', choose }
    })
    await wrapper.get('button.alternative').trigger('click')
    expect(answers()).toEqual([[false]])
    expect(choose).toHaveBeenCalledOnce()
    wrapper.unmount()
  })

  it('öffnet sich modal als Rückfrage mit Frage, Erklärung und Kennung', () => {
    const { wrapper } = mountQuestion()
    const dialog = wrapper.get('dialog')
    expect((dialog.element as HTMLDialogElement).open).toBe(true)
    expect(dialog.attributes('role')).toBe('alertdialog')
    expect(dialog.classes()).toContain('stop-question')
    expect(wrapper.get('h1').text()).toBe('Session „Alpha“ beenden?')
    expect(wrapper.get('#confirm-detail').text()).toBe('Die Unterhaltung bleibt erhalten.')
    wrapper.unmount()
  })

  it('setzt bei einer zerstörenden Frage den Fokus auf „Abbrechen“ (autofocus), Ja ist rot', () => {
    const { wrapper } = mountQuestion()
    const cancel = wrapper.get('button.cancel')
    expect(cancel.text()).toBe('Abbrechen Esc')
    expect((cancel.element as HTMLButtonElement).autofocus).toBe(true)
    const confirm = wrapper.get('button.confirm')
    expect((confirm.element as HTMLButtonElement).autofocus).toBe(false)
    expect(confirm.classes()).toContain('danger')
    wrapper.unmount()
  })

  it('wählt sonst Ja vor, ohne Erklärung auch ohne Absatz', () => {
    const { wrapper } = mountQuestion({ title: 'Link öffnen?', action: 'Öffnen' })
    const confirm = wrapper.get('button.confirm')
    expect((confirm.element as HTMLButtonElement).autofocus).toBe(true)
    expect(confirm.classes()).toContain('primary')
    expect(wrapper.find('#confirm-detail').exists()).toBe(false)
    expect(wrapper.get('dialog').attributes('aria-describedby')).toBeUndefined()
    wrapper.unmount()
  })

  it('gibt den Fokus beim Verschwinden dorthin zurück, wo er war', () => {
    const { wrapper } = mountQuestion()
    expect(wrapper.getComponent(ModalDialog).props('returnFocus')).toBe(true)
    wrapper.unmount()
  })

  it('antwortet mit Ja', async () => {
    const { wrapper, answers } = mountQuestion()
    expect(wrapper.get('button.confirm').text()).toBe('Beenden')
    await wrapper.get('button.confirm').trigger('click')
    expect(answers()).toEqual([[true]])
    wrapper.unmount()
    expect(answers()).toEqual([[true]])
  })

  it('sperrt Ja, solange die Erklärung noch fehlt; Nein geht, und vorgelesen wird erst die fertige', async () => {
    const { wrapper, answers } = mountQuestion({
      ...stop,
      destructive: false,
      pending: true,
      actionRoom: 'Alles beenden'
    })
    const confirm = wrapper.get('button.confirm')
    expect(confirm.attributes()).toMatchObject({ disabled: '', 'data-room': 'Alles beenden' })
    expect(confirm.text()).toBe('Beenden')
    expect((wrapper.get('button.cancel').element as HTMLButtonElement).autofocus).toBe(true)
    expect(wrapper.get('.detail').attributes()).toMatchObject({ 'aria-live': 'polite', 'aria-busy': 'true' })
    await confirm.trigger('click')
    expect(answers()).toEqual([])
    await wrapper.setProps({ question: { ...stop, pending: false } })
    expect(wrapper.get('.detail').attributes('aria-busy')).toBe('false')
    await confirm.trigger('click')
    expect(answers()).toEqual([[true]])
    wrapper.unmount()
  })

  it('antwortet mit „Abbrechen“ und dem ✕ Nein', async () => {
    for (const selector of ['button.cancel', 'button.close']) {
      const { wrapper, answers } = mountQuestion()
      await wrapper.get(selector).trigger('click')
      expect(answers()).toEqual([[false]])
      wrapper.unmount()
    }
  })

  it('antwortet auf Esc mit Nein und lässt den Dialog selbst stehen', () => {
    const { wrapper, answers } = mountQuestion()
    const cancel = new Event('cancel', { cancelable: true })
    wrapper.get('dialog').element.dispatchEvent(cancel)
    expect(cancel.defaultPrevented).toBe(true)
    expect(answers()).toEqual([[false]])
    wrapper.unmount()
  })

  it('zählt das Verschwinden des Dialogs als Nein, aber nur einmal', () => {
    const { wrapper, answers } = mountQuestion()
    wrapper.unmount()
    expect(answers()).toEqual([[false]])
  })

  it('beschriftet das ✕ für Hilfsmittel', () => {
    const { wrapper } = mountQuestion()
    expect(wrapper.get('button.close').attributes('aria-label')).toBe('Dialog schließen')
    wrapper.unmount()
  })
})
