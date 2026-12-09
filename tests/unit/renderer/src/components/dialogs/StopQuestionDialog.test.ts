import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../../mount'
import StopQuestionDialog from '../../../../../../src/renderer/src/components/dialogs/StopQuestionDialog.vue'

const question = { requestId: 1, message: 'Session „Alpha“ beenden?', detail: 'Die Unterhaltung bleibt erhalten.' }

function mountQuestion() {
  const onAnswer = vi.fn()
  const mounted = mountWithApp(StopQuestionDialog, { props: { question, onAnswer }, attach: true })
  const answers = () => onAnswer.mock.calls
  return { ...mounted, answers }
}

describe('StopQuestionDialog', () => {
  it('öffnet sich modal als Rückfrage mit Frage und Erklärung', () => {
    const { wrapper } = mountQuestion()
    const dialog = wrapper.get('dialog')
    expect((dialog.element as HTMLDialogElement).open).toBe(true)
    expect(dialog.attributes('role')).toBe('alertdialog')
    expect(wrapper.get('h1').text()).toBe('Session „Alpha“ beenden?')
    expect(wrapper.get('#stop-question-detail').text()).toBe('Die Unterhaltung bleibt erhalten.')
    wrapper.unmount()
  })

  it('setzt den Fokus auf „Abbrechen“ (autofocus), nicht auf „Beenden“', () => {
    const { wrapper } = mountQuestion()
    const cancel = wrapper.get('button.cancel')
    expect(cancel.text()).toBe('Abbrechen Esc')
    expect((cancel.element as HTMLButtonElement).autofocus).toBe(true)
    expect((wrapper.get('button.confirm').element as HTMLButtonElement).autofocus).toBe(false)
    wrapper.unmount()
  })

  it('antwortet mit „Beenden“ Ja', async () => {
    const { wrapper, answers } = mountQuestion()
    expect(wrapper.get('button.confirm').text()).toBe('Beenden')
    await wrapper.get('button.confirm').trigger('click')
    expect(answers()).toEqual([[true]])
    wrapper.unmount()
    expect(answers()).toEqual([[true]])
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
