import { GUARD_MS } from '@src/renderer/src/phone/composables/use-tap-guard'
import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import PhoneComposer from '@src/renderer/src/phone/components/composer/PhoneComposer.vue'

const composer = (props: Partial<InstanceType<typeof PhoneComposer>['$props']> = {}) =>
  mount(PhoneComposer, {
    props: { label: 'Nachricht', placeholder: 'Nachricht', ready: true, modelValue: 'Weiter', ...props }
  })
const send = 'button[aria-label="Senden"]'
const stop = 'button[aria-label="Unterbrechen"]'

it('sendet mit dem Knopf, nicht solange nichts bereit oder etwas unterwegs ist', async () => {
  const view = composer()
  await view.get('form').trigger('submit')
  expect(view.emitted('send')).toHaveLength(1)
  await view.setProps({ locked: true })
  await view.get('form').trigger('submit')
  expect(view.get('textarea').attributes('readonly')).toBeDefined()
  await view.setProps({ locked: false, ready: false })
  await view.get('form').trigger('submit')
  expect(view.emitted('send')).toHaveLength(1)
  expect(view.get(send).attributes('disabled')).toBeDefined()
})

it('zeigt im Lauf an einem Platz „Unterbrechen“ oder, sobald jemand im Feld schreibt, „Senden“', async () => {
  vi.useFakeTimers()
  const view = composer({ interruptible: true, modelValue: 'Weiter' })
  const shown = () => [view.find(stop).exists(), view.find(send).exists()]
  expect(shown()).toEqual([true, false])
  await vi.advanceTimersByTimeAsync(GUARD_MS)
  await view.get('textarea').trigger('focusin')
  expect(shown()).toEqual([false, true])
  expect(view.get(send).attributes('disabled')).toBeUndefined()
  // Der Weg mit der Tastatur zum Knopf verlässt das Eingabefeld nicht.
  await view.get('textarea').trigger('focusout', { relatedTarget: view.get(send).element })
  expect(shown()).toEqual([false, true])
  await view.setProps({ modelValue: ' ' })
  expect(shown()).toEqual([true, false])
  await view.setProps({ modelValue: 'Weiter' })
  await view.get('textarea').trigger('focusout')
  expect(shown()).toEqual([true, false])
  await view.get(stop).trigger('click')
  expect(view.emitted('interrupt')).toBeUndefined()
  await vi.advanceTimersByTimeAsync(GUARD_MS)
  await view.get(stop).trigger('click')
  expect(view.emitted('interrupt')).toHaveLength(1)
  vi.useRealTimers()
})

it('sendet den Entwurf nicht, wenn der Lauf endet, während jemand „Unterbrechen“ antippt', async () => {
  vi.useFakeTimers()
  const view = composer({ interruptible: true, modelValue: 'Entwurf' })
  await view.setProps({ interruptible: false })
  await view.get('form').trigger('submit')
  expect(view.emitted('send')).toBeUndefined()
  await vi.advanceTimersByTimeAsync(GUARD_MS)
  await view.get('form').trigger('submit')
  expect(view.emitted('send')).toHaveLength(1)
  vi.useRealTimers()
})

it('nennt die Länge erst kurz vor der Grenze des Rechners', async () => {
  const view = composer()
  expect(view.text()).toBe('')
  await view.setProps({ modelValue: 'x'.repeat(3900) })
  expect(view.text()).toBe('3.900 / 4.000')
})

it('lässt die Eingabetaste eine neue Zeile beginnen', async () => {
  const view = composer()
  const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
  view.get('textarea').element.dispatchEvent(enter)
  expect([enter.defaultPrevented, view.emitted('send')]).toEqual([false, undefined])
})
