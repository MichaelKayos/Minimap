import { expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { harnessDetails } from '@src/shared/contract/harness-details'
import { terminalTurns } from '@src/shared/harness/turns'
import HarnessPage from '@src/renderer/src/components/harness-details/HarnessPage.vue'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { session } from '@tests/unit/builders'
it('blättert bis zum ersten Auftrag und lässt die fixierte Eingabe beim Rückweg stehen', async () => {
  const api = createFakeApi()
  const history = Array.from({ length: 203 }, (_, i) => ({
    kind: 'message' as const,
    role: 'user' as const,
    text: 'Text ' + (i + 1)
  }))
  api.answer(harnessDetails.turns, ({ through, key, rowsOnly }) => {
    const rows = terminalTurns('s', 'demo', history, through)
    return {
      rows,
      detail: rowsOnly ? null : ((key ? rows.find((row) => row.key === key) : rows[0]) ?? null),
      more: rows.length === 100
    }
  })
  const { wrapper } = mountWithApp(HarnessPage, { api, language: 'en' })
  useSessionsStore().sessions = [session({ id: 's', kind: 'native', title: 'Karte' })]
  await flushPromises()
  await wrapper.get('select').setValue('s')
  await flushPromises()
  await wrapper.findAll('.tabs button')[1]!.trigger('click')
  for (let i = 0; i < 2; i++) {
    await wrapper.findAll('aside nav button').at(-1)!.trigger('click')
    await flushPromises()
  }
  expect(wrapper.get('nav').text()).toContain('Turns 1 to 3')
  await wrapper.findAll('.rows button').at(-1)!.trigger('click')
  await flushPromises()
  await wrapper.findAll('.flow button')[0]!.trigger('click')
  await wrapper.get('.heading button').trigger('click')
  expect(wrapper.get('pre').text()).toBe('Text 1')
  await wrapper.get('nav button').trigger('click')
  await flushPromises()
  expect(wrapper.get('nav').text()).toContain('Turns 104 to 203')
  expect(wrapper.get('pre').text()).toBe('Text 1')
  wrapper.unmount()
})
it('speichert die ausdrückliche Entscheidung in den Einstellungen des Profils', async () => {
  const api = createFakeApi()
  api.answer(harnessDetails.turns, () => ({ rows: [], detail: null, more: false }))
  const { wrapper } = mountWithApp(HarnessPage, { api, language: 'en' })
  const keep = wrapper.get('input[type=checkbox]')
  expect(wrapper.text()).toContain('Always save logs')
  await keep.setValue(true)
  expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'alwaysSaveLogs', value: true })
  wrapper.unmount()
})
it('zeigt parallele Werkzeuge auf derselben Achse, Kosten und Dauer auch ohne freigegebene Inhalte', async () => {
  const api = createFakeApi()
  const [row] = terminalTurns('s', 'demo', [{ kind: 'message', role: 'user', text: 'Frage' }])
  const detail = {
    ...row!,
    at: 1000,
    endedAt: 3000,
    status: 'completed' as const,
    costUSD: 0.25,
    tools: 2,
    steps: [1200, 1400].map((at) => ({
      kind: 'tool' as const,
      action: 'command' as const,
      name: 'privat',
      state: 'completed',
      output: 'A',
      at,
      duration: 600
    }))
  }
  api.answer(harnessDetails.turns, () => ({ rows: [detail], detail, more: false }))
  const { wrapper } = mountWithApp(HarnessPage, { api, language: 'en' })
  await flushPromises()
  expect(wrapper.text()).toContain('Provider reported')
  expect(wrapper.text()).toContain('600 ms')
  expect(wrapper.text()).not.toContain('privat')
  expect(wrapper.findAll('.track i').map((bar) => bar.attributes('style'))).toEqual([
    'left: 10%; width: 30%;',
    'left: 20%; width: 30%;'
  ])
  await wrapper.get('.heading button').trigger('click')
  expect(wrapper.text()).toContain('privat')
  wrapper.unmount()
})
it('verwirft eine verspätete Auswahl nach dem Zurückwechseln', async () => {
  const api = createFakeApi()
  const rows = terminalTurns('s', 'demo', [
    { kind: 'message', role: 'user', text: 'B' },
    { kind: 'message', role: 'user', text: 'A' }
  ])
  let finish = () => {}
  const pending = new Promise<void>((resolve) => {
    finish = resolve
  })
  api.answer(harnessDetails.turns, async ({ key }) => {
    if (key) await pending
    return { rows, detail: rows[key ? 1 : 0]!, more: false }
  })
  const { wrapper } = mountWithApp(HarnessPage, { api, language: 'en' })
  await flushPromises()
  const buttons = wrapper.findAll('.rows button')
  await buttons[1]!.trigger('click')
  await buttons[0]!.trigger('click')
  finish()
  await flushPromises()
  expect(wrapper.get('.meta').text()).toContain('Turn 2')
  await wrapper.findAll('.flow button')[0]!.trigger('click')
  await wrapper.get('.heading button').trigger('click')
  expect(wrapper.get('pre').text()).toBe('A')
  wrapper.unmount()
})
it('fixiert die Antwort auch nach dem Herausrollen und folgt erst auf Wunsch wieder', async () => {
  const api = createFakeApi()
  let count = 6
  api.answer(harnessDetails.turns, ({ key }) => {
    const rows = terminalTurns(
      's',
      'demo',
      Array.from({ length: count }, (_, i) => [
        { kind: 'message' as const, role: 'user' as const, text: 'Frage ' + i },
        { kind: 'message' as const, role: 'assistant' as const, text: 'Antwort ' + i }
      ]).flat()
    )
    return { rows, detail: (key ? rows.find((row) => row.key === key) : rows[0]) ?? null, more: false }
  })
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  const { wrapper } = mountWithApp(HarnessPage, { api, language: 'en' })
  try {
    await flushPromises()
    expect(wrapper.findAll('.rows button')).toHaveLength(5)
    await wrapper.findAll('.flow button')[3]!.trigger('click')
    expect(wrapper.text()).not.toContain('Antwort')
    await wrapper.get('.heading button').trigger('click')
    expect(wrapper.text()).toContain('Antwort 5')
    count = 110
    await vi.advanceTimersByTimeAsync(3100)
    await flushPromises()
    expect(wrapper.text()).toContain('Antwort 5')
    expect(wrapper.text()).toContain('Outside the log')
    await wrapper.findAll('.tabs button')[1]!.trigger('click')
    expect(wrapper.findAll('.rows button')).toHaveLength(100)
    await wrapper.findAll('.controls button').at(-1)!.trigger('click')
    await flushPromises()
    expect(wrapper.get('.meta').text()).toContain('110')
    expect(wrapper.text()).not.toContain('Antwort 5')
  } finally {
    wrapper.unmount()
    vi.useRealTimers()
  }
})
