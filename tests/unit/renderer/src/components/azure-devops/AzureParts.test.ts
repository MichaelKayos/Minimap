/** Bausteine der Seite „Azure DevOps“: Name und Beschreibung der Felder, Rückfrage und wie laut ein Grund ist. */
import { h } from 'vue'
import { describe, expect, it } from 'vitest'
import AzureField from '@src/renderer/src/components/azure-devops/AzureField.vue'
import AzureQuestion from '@src/renderer/src/components/azure-devops/AzureQuestion.vue'
import AzureReason from '@src/renderer/src/components/azure-devops/AzureReason.vue'
import { mountWithApp } from '@tests/unit/mount'

describe('Feld', () => {
  const field = (error?: string) =>
    mountWithApp(AzureField, {
      props: { label: 'Organisation', modelValue: 'nordlicht', suggested: 'nordlicht', error },
      attach: true
    }).wrapper

  it('heißt nur wie seine Beschriftung; Herkunft und Fehler gehören nicht zum Namen', () => {
    const wrapper = field('Nicht zulässig')
    const input = wrapper.get('input').element
    expect(Array.from(input.labels ?? [], (label) => label.textContent)).toEqual(['Organisation'])
    expect(wrapper.get('.caption').text()).toBe('Organisation · Aus origin')
    const described = input.getAttribute('aria-describedby')
    expect(wrapper.get('[role="alert"]').attributes('id')).toBe(described)
    expect(wrapper.get('[role="alert"]').text()).toBe('Nicht zulässig')
  })

  it('verweist nur mit einem Fehler auf eine Beschreibung', () => {
    expect(field().get('input').attributes()).not.toHaveProperty('aria-describedby')
  })
})

it('zwei Rückfragen zugleich haben je ihren eigenen Namen', () => {
  const Two = () => ['Eins', 'Zwei'].map((title) => h(AzureQuestion, { title, action: 'Ja' }))
  mountWithApp(Two, { attach: true })
  const dialogs = Array.from(document.querySelectorAll('[role="alertdialog"]'))
  const ids = dialogs.map((dialog) => dialog.getAttribute('aria-labelledby'))
  expect(new Set(ids).size).toBe(2)
  expect(dialogs.map((dialog, at) => dialog.querySelector('h1')?.id === ids[at])).toEqual([true, true])
})

it.each([
  ['cancelled', 'status', true],
  ['timeout', 'alert', false]
] as const)('der Grund %s steht mit role="%s" da', (reason, role, calm) => {
  const { wrapper } = mountWithApp(AzureReason, { props: { reason } })
  expect(wrapper.get('.reason').attributes('role')).toBe(role)
  expect(wrapper.get('.reason').classes('calm')).toBe(calm)
})
