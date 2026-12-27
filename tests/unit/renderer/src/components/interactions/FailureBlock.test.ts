// Ticket 56, Q89: Ausfallsimulation als Baustein im App-Rahmen ohne Gast. Dienst, Versuchsdauer und Erholung als
// Fakten, die Strategie ohne Vorauswahl, Wiederholungen und Pause nur bei „Wiederholen“, die Zeitachse mit dem Ausgang
// als Wort. Nichts wartet und nichts verbindet sich mit dem Dienst.
import failure from '@fixtures/agent-driven-interactions/quick/failure.json'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { sid } from '@tests/fakes/session-id'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const fetchSpy = vi.fn()

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval'] })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    }
  )
  vi.stubGlobal('matchMedia', () => ({ addEventListener: () => {}, removeEventListener: () => {} }))
  vi.stubGlobal('fetch', fetchSpy)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  fetchSpy.mockReset()
})

function failureItem(values?: ComposeValues): FrameItem {
  const frame = quickFrameOf(failure.example.content)!
  return {
    interactionId: 'i-failure',
    version: 1,
    sessionId: sid('s1'),
    state: 'pending',
    block: 'failure',
    question: frame.question,
    compose: frame.compose!,
    ...(values && { values })
  }
}

function mountFrame(item: FrameItem) {
  const fake = createFakeApi()
  let values: ComposeValues = { ...item.values }
  fake.answer(interactions.open, () => ({ local: true }))
  fake.answer(interactions.select, (input) => {
    if ('leafId' in input) values = { ...values, [input.leafId]: input.value }
    return { ...item, values, shownHere: true }
  })
  const mounted = mountWithApp(InteractionFrame, { props: { item }, attach: true, api: fake })
  const sync = async () => {
    await flushPromises()
    await mounted.wrapper.setProps({ item: { ...item, values } })
  }
  return { ...mounted, sync }
}

type Mounted = ReturnType<typeof mountFrame>
const sendDisabled = (wrapper: Mounted['wrapper']) =>
  wrapper.get('[data-test="send"]').attributes('disabled') !== undefined

describe('Baustein failure im App-Rahmen', () => {
  it('zeigt Dienst und Zeiten als Fakten, die Strategie ohne Vorauswahl und noch keine Zeitachse', async () => {
    const { wrapper, api: fake } = mountFrame(failureItem())
    await flushPromises()
    expect(wrapper.get('.frame-surface').attributes('aria-label')).toBe('Ausfallsimulation')
    expect(wrapper.get('[data-test="failure-service"]').text()).toBe('Importdienst')
    expect(wrapper.get('[data-test="failure-attempt"]').text()).toBe('800 ms')
    expect(wrapper.get('[data-test="failure-recovery"]').text()).toBe('2.100 ms')
    expect(wrapper.findAll('[data-test="failure-strategy"] input')).toHaveLength(3)
    expect(wrapper.findAll('[data-test="failure-strategy"] input:checked')).toHaveLength(0)
    expect(wrapper.find('[data-test="failure-retries"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="failure-timeline"]').exists()).toBe(false)
    expect(sendDisabled(wrapper)).toBe(true)
    expect(fake.interactions.select).not.toHaveBeenCalled()
  })

  it('rechnet bei Wiederholen mit 2 Versuchen und 250 ms Pause die Zeitachse; Versuch drei gelingt', async () => {
    const { wrapper, api: fake, sync } = mountFrame(failureItem())
    await flushPromises()
    await wrapper.get('[data-test="failure-strategy"] input[value="retry"]').setValue(true)
    await sync()
    expect(wrapper.get('[data-test="failure-retries"]').element).toHaveProperty('value', '')
    expect(sendDisabled(wrapper)).toBe(true)
    await wrapper.get('[data-test="failure-retries"]').setValue('2')
    await sync()
    await wrapper.get('[data-test="failure-pauseMs"]').setValue('255')
    await sync()
    expect(fake.interactions.select.mock.lastCall?.[0]).toMatchObject({ leafId: 'retries', value: 2 })
    // 255 liegt nicht im Raster: nichts gewählt, daneben steht weiter „Nicht gesetzt“.
    expect(wrapper.findAll('.wait output').map((output) => output.text())).toEqual(['2', 'Nicht gesetzt'])
    await wrapper.get('[data-test="failure-pauseMs"]').setValue('250')
    await sync()
    const rows = wrapper.findAll('[data-test="failure-timeline"] tbody tr').map((row) => row.text())
    expect(rows).toHaveLength(3)
    expect(rows[0]).toContain('Zeitüberschreitung')
    expect(rows[2]).toContain('2.100')
    expect(rows[2]).toContain('2.900')
    expect(rows[2]).toContain('Erfolgreich')
    expect(wrapper.get('[data-test="failure-outcome"]').text()).toBe('Erholt nach 2.900 ms')
    expect(wrapper.get('[data-test="draft"]').text()).toContain(
      'Bei Fehler: Wiederholen · Zusätzliche Versuche: 2 · Pause in ms: 250'
    )
    expect(sendDisabled(wrapper)).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('blendet nach dem Wechsel auf lokale Kopie Wiederholungen und Pause aus und sendet nur die Strategie', async () => {
    const { wrapper, api: fake, sync } = mountFrame(failureItem({ strategy: 'retry', retries: 2, pauseMs: 250 }))
    await flushPromises()
    await wrapper.get('[data-test="failure-strategy"] input[value="cache"]').setValue(true)
    await sync()
    expect(wrapper.find('[data-test="failure-retries"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="failure-outcome"]').text()).toBe(
      'Lokale Kopie nach 800 ms · möglicherweise veraltet'
    )
    expect(wrapper.get('[data-test="draft"]').text()).toBe('Bei Fehler: Lokale Kopie')
    await wrapper.get('[data-test="send"]').trigger('click')
    await flushPromises()
    expect(fake.interactions.send).toHaveBeenCalledWith(expect.objectContaining({ action: 'send' }))
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
