// Eine Frage mit der Tastatur beantworten (agent-inbox/57): Die Tasten gelten nur, solange der Fokus in ihrer Nachricht steht.
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import InboxView from '@src/renderer/src/components/agent-inbox/InboxView.vue'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { message, snapshot } from '@tests/fakes/inbox-snapshot'
import { mountWithApp } from '@tests/unit/mount'

let mounted: VueWrapper | undefined
afterEach(() => mounted?.unmount())

const question = message(7, {
  from: 'agent:tester',
  to: ['human:owner'],
  kind: 'question',
  question: { reason: 'Beide gehen.', options: ['Erst Tests', 'Erst Code'] }
})

async function show() {
  const answer = vi.fn().mockResolvedValue({ value: {} })
  const { wrapper, pinia } = mountWithApp(InboxView, {
    attach: true,
    api: {
      inbox: { list: vi.fn().mockResolvedValue(snapshot([question])), answerQuestion: answer },
      inboxAccess: { list: vi.fn().mockResolvedValue({ value: { trust: 'approval', grants: [] } }) },
      host: { id: 'win32' }
    }
  })
  mounted = wrapper
  useInboxStore(pinia).follow()
  await flushPromises()
  const article = wrapper.get<HTMLElement>(`[data-inbox-message="${question.id}"]`)
  const chosen = () =>
    article.findAll<HTMLInputElement>('input[type=radio]').findIndex((radio) => radio.element.checked)
  return { wrapper, article, chosen, answer }
}

it('wählt mit einer Ziffer und sendet mit Enter', async () => {
  const { article, chosen, answer } = await show()
  await article.trigger('keydown', { key: '2' })
  expect(chosen()).toBe(1)
  await article.trigger('keydown', { key: 'Enter' })
  await flushPromises()
  expect(answer).toHaveBeenCalledOnce()
  expect(answer.mock.calls[0]![0].action).toEqual({ kind: 'answer', option: 1, note: '' })
})

it('setzt bei der eigenen Antwort den Fokus ins Textfeld; dort bleiben Ziffern und Enter Text', async () => {
  const { article, chosen, answer } = await show()
  await article.trigger('keydown', { key: '3' })
  await flushPromises()
  const field = article.get<HTMLTextAreaElement>('textarea')
  expect(document.activeElement).toBe(field.element)
  await field.setValue('Beides zugleich')
  await field.trigger('keydown', { key: '1' })
  await field.trigger('keydown', { key: 'Enter' })
  expect(chosen()).toBe(2)
  expect(answer).not.toHaveBeenCalled()
  await field.trigger('keydown', { key: 'Enter', ctrlKey: true })
  await flushPromises()
  expect(answer).toHaveBeenCalledOnce()
})

it('lässt Kürzel anderer Bereiche in Ruhe', async () => {
  const { article, chosen, answer } = await show()
  const press = (target: EventTarget, init: KeyboardEventInit) => {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
    target.dispatchEvent(event)
    return event.defaultPrevented
  }
  expect(press(document.body, { key: '1' })).toBe(false)
  expect(press(article.element, { key: '1', ctrlKey: true })).toBe(false)
  expect(press(article.element, { key: '1', altKey: true })).toBe(false)
  expect(press(article.element, { key: '9' })).toBe(false)
  expect(press(article.get('button').element, { key: 'Enter' })).toBe(false)
  expect(chosen()).toBe(-1)
  expect(answer).not.toHaveBeenCalled()
})

it('sendet beim Zusammensetzen eines Zeichens und mit gehaltener Taste nichts', async () => {
  const { article, chosen, answer } = await show()
  await article.trigger('keydown', { key: '1', isComposing: true })
  await article.trigger('keydown', { key: '1', repeat: true })
  expect(chosen()).toBe(-1)
  await article.trigger('keydown', { key: '1' })
  await article.trigger('keydown', { key: 'Enter', repeat: true })
  await article.get('textarea').trigger('keydown', { key: 'Enter', ctrlKey: true, isComposing: true })
  expect(answer).not.toHaveBeenCalled()
})

it('sendet eine Antwort einmal, solange sie unterwegs ist; nach einem Fehler geht sie wieder', async () => {
  const { article, answer } = await show()
  let respond: (result: object) => void = () => {}
  answer.mockImplementation(() => new Promise((resolve) => (respond = resolve)))
  await article.trigger('keydown', { key: '1' })
  await article.trigger('keydown', { key: 'Enter' })
  await article.trigger('keydown', { key: 'Enter' })
  expect(answer).toHaveBeenCalledOnce()
  respond({ reason: 'failed' })
  await flushPromises()
  await article.trigger('keydown', { key: 'Enter' })
  expect(answer).toHaveBeenCalledTimes(2)
})
