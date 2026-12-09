import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../../mount'
import type { Ask } from '../../../../../../src/renderer/src/stores/editing'
import AskDialog from '../../../../../../src/renderer/src/components/dialogs/AskDialog.vue'

function ask(fields: Partial<Ask> = {}): Ask {
  return {
    id: 1,
    message: 'Änderungen an „notiz.md“ speichern?',
    detail: 'Sonst gehen sie verloren.',
    choices: [
      { id: 'save', label: 'Speichern' },
      { id: 'discard', label: 'Verwerfen' },
      { id: 'cancel', label: 'Abbrechen' }
    ],
    cancelId: 'cancel',
    resolve: vi.fn(),
    ...fields
  }
}

describe('AskDialog', () => {
  it('öffnet sich modal und zeigt Frage, Erklärung und Knöpfe', () => {
    const { wrapper } = mountWithApp(AskDialog, { props: { ask: ask() }, attach: true })
    const dialog = wrapper.get('dialog').element as HTMLDialogElement
    expect(dialog.open).toBe(true)
    expect(wrapper.get('h1').text()).toBe('Änderungen an „notiz.md“ speichern?')
    expect(wrapper.get('#ask-detail').text()).toBe('Sonst gehen sie verloren.')
    expect(wrapper.findAll('button').map((b) => b.text())).toEqual(['Speichern', 'Verwerfen', 'Abbrechen'])
    expect(wrapper.get('button.primary').text()).toBe('Speichern')
    wrapper.unmount()
  })

  it('wählt vor: ohne Vorgabe den ersten Knopf, sonst `defaultId`', () => {
    const first = mountWithApp(AskDialog, { props: { ask: ask() } }).wrapper
    expect(first.findAll('button').map((b) => (b.element as HTMLButtonElement).autofocus)).toEqual([true, false, false])
    const chosen = mountWithApp(AskDialog, { props: { ask: ask({ defaultId: 'cancel' }) } }).wrapper
    expect(chosen.findAll('button').map((b) => (b.element as HTMLButtonElement).autofocus)).toEqual([
      false,
      false,
      true
    ])
  })

  it('meldet die Wahl, und Esc wählt `cancelId`', async () => {
    const question = ask()
    const { wrapper } = mountWithApp(AskDialog, { props: { ask: question }, attach: true })
    await wrapper.findAll('button')[1]!.trigger('click')
    expect(question.resolve).toHaveBeenLastCalledWith('discard')

    const cancel = new Event('cancel', { cancelable: true })
    wrapper.get('dialog').element.dispatchEvent(cancel)
    expect(cancel.defaultPrevented).toBe(true)
    expect(question.resolve).toHaveBeenLastCalledWith('cancel')
    wrapper.unmount()
  })

  it('beschreibt den Dialog mit der Warnung, wenn es eine gibt', () => {
    const { wrapper } = mountWithApp(AskDialog, { props: { ask: ask({ warning: 'Die Datei ist schreibgeschützt.' }) } })
    expect(wrapper.get('dialog').attributes('aria-describedby')).toBe('ask-detail ask-warning')
    expect(wrapper.get('#ask-warning').text()).toBe('Die Datei ist schreibgeschützt.')
  })
})
