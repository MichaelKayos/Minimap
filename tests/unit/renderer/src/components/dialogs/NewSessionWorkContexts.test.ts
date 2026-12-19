import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import NewSessionWorkContexts from '@src/renderer/src/components/dialogs/NewSessionWorkContexts.vue'
import { mountWithApp } from '@tests/unit/mount'

// Arbeitsstand-Zugang im Dialog „Neue Session“ (M15, Ticket 69).

async function mounted(available: Promise<boolean>, modelValue?: true) {
  const result = mountWithApp(NewSessionWorkContexts, {
    props: { providerId: 'claude', disabled: false, modelValue },
    api: { workContextMcp: { available: () => available } }
  })
  await flushPromises()
  return result
}

describe('Arbeitsstand-Zugang beim Start (Ticket 69)', () => {
  it('bietet die Wahl nur für Claude an und meldet sie als Wert', async () => {
    const { wrapper } = await mounted(Promise.resolve(true))
    expect(wrapper.text()).toBe('Arbeitsstand-Zugang')
    await wrapper.find('input').setValue(true)
    expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
    await wrapper.setProps({ providerId: 'gemini' })
    expect(wrapper.find('input').exists()).toBe(false)
  })

  it('zeigt die Wahl nicht, wenn der Build keinen MCP-Prozess starten kann, und hebt eine gesetzte auf', async () => {
    const { wrapper } = await mounted(Promise.resolve(false), true)
    expect(wrapper.find('input').exists()).toBe(false)
    expect(wrapper.emitted('update:modelValue')).toEqual([[undefined]])
  })

  it('zeigt die Wahl nicht, solange die Fähigkeit unbekannt ist', async () => {
    const { wrapper } = await mounted(new Promise<boolean>(() => undefined))
    expect(wrapper.find('input').exists()).toBe(false)
  })
})
