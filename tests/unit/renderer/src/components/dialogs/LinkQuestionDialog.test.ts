import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../../mount'
import LinkQuestionDialog from '../../../../../../src/renderer/src/components/dialogs/LinkQuestionDialog.vue'

function mountQuestion() {
  const onAnswer = vi.fn()
  const mounted = mountWithApp(LinkQuestionDialog, {
    props: { uri: 'https://beispiel.example/pfad?mit=langer&abfrage=1', text: 'https://claude.ai', onAnswer },
    attach: true
  })
  return { ...mounted, answers: () => onAnswer.mock.calls }
}

describe('LinkQuestionDialog', () => {
  it('zeigt die volle Adresse und den Text aus dem Terminal', () => {
    const { wrapper } = mountQuestion()
    expect((wrapper.get('dialog').element as HTMLDialogElement).open).toBe(true)
    expect(wrapper.get('h1').text()).toBe('Link öffnen?')
    expect(wrapper.get('code.address').text()).toBe('https://beispiel.example/pfad?mit=langer&abfrage=1')
    expect(wrapper.get('.shown').text()).toBe('Text im Terminal: https://claude.ai')
    wrapper.unmount()
  })

  it('setzt den Fokus auf „Abbrechen“, nicht auf „Im Browser öffnen“', () => {
    const { wrapper } = mountQuestion()
    expect((wrapper.get('button.cancel').element as HTMLButtonElement).autofocus).toBe(true)
    expect((wrapper.get('button.confirm').element as HTMLButtonElement).autofocus).toBe(false)
    wrapper.unmount()
  })

  it('antwortet mit „Im Browser öffnen“ Ja', async () => {
    const { wrapper, answers } = mountQuestion()
    expect(wrapper.get('button.confirm').text()).toBe('Im Browser öffnen')
    await wrapper.get('button.confirm').trigger('click')
    expect(answers()).toEqual([[true]])
    wrapper.unmount()
    expect(answers()).toEqual([[true]])
  })

  it('antwortet mit „Abbrechen“ und ✕ Nein', async () => {
    for (const selector of ['button.cancel', 'button.close']) {
      const { wrapper, answers } = mountQuestion()
      await wrapper.get(selector).trigger('click')
      expect(answers()).toEqual([[false]])
      wrapper.unmount()
    }
  })

  it('zählt Esc und das Verschwinden als Nein, jedes Mal einmal', () => {
    const { wrapper, answers } = mountQuestion()
    const cancel = new Event('cancel', { cancelable: true })
    wrapper.get('dialog').element.dispatchEvent(cancel)
    expect(cancel.defaultPrevented).toBe(true)
    wrapper.unmount()
    expect(answers()).toEqual([[false]])
  })
})
