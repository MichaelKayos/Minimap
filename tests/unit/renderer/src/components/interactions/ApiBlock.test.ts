// Ticket 54, Q89: API-Vergleich als Baustein im App-Rahmen ohne Gast. Der Endpunkt ist nur Text, die Änderungen stehen
// in der Datensicht aus 37, der Weg hat keine Vorauswahl, und gesendet wird erst mit einem Weg; nichts ruft den
// Endpunkt auf.
import api from '@fixtures/agent-driven-interactions/quick/api.json'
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
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  fetchSpy.mockReset()
})

function apiItem(values?: ComposeValues): FrameItem {
  const frame = quickFrameOf(api.example.content)!
  return {
    interactionId: 'i-api',
    version: 1,
    sessionId: sid('s1'),
    state: 'pending',
    block: 'api',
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

describe('Baustein api im App-Rahmen', () => {
  it('zeigt Endpunkt als Text, Änderungen mit Verbrauchern und den Weg ohne Vorauswahl', async () => {
    const { wrapper, api: fake } = mountFrame(apiItem())
    await flushPromises()
    expect(wrapper.get('.frame-surface').attributes('aria-label')).toBe('API-Vergleich')
    const endpoint = wrapper.get('[data-test="api-endpoint"]')
    expect(endpoint.text()).toBe('GET /imports/{id}')
    expect(endpoint.element.closest('a')).toBeNull()
    const rows = wrapper.findAll('[data-test="api-changes"] tbody tr').map((row) => row.text())
    expect(rows).toHaveLength(3)
    expect(rows[0]).toContain('rowCount · number')
    expect(rows[0]).toContain('Dashboard, CLI')
    expect(rows[1]).toContain('Keine bekannten Verbraucher')
    expect(wrapper.get('[data-test="api-changes"]').text()).not.toMatch(/kompatibel|verträglich|kein Bruch/i)
    // Die Änderungen sind nur Ansicht: keine wählbare Zeile, kein Beleg.
    expect(wrapper.findAll('[data-test="api-changes"] tbody button')).toHaveLength(0)
    expect(wrapper.findAll('[data-test="api-policy"] input')).toHaveLength(3)
    expect(wrapper.findAll('[data-test="api-policy"] input:checked')).toHaveLength(0)
    expect(sendDisabled(wrapper)).toBe(true)
    expect(fake.interactions.select).not.toHaveBeenCalled()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('sendet erst mit einem Weg; Vorschau und gesendete Werte nennen Weg, Änderungen und Hinweis', async () => {
    const { wrapper, api: fake, sync } = mountFrame(apiItem())
    await flushPromises()
    await wrapper.get('[data-field="note"] textarea').setValue('CLI zuerst umstellen.')
    await sync()
    expect(sendDisabled(wrapper)).toBe(true)
    await wrapper.get('[data-test="api-policy"] input[value="version"]').setValue(true)
    await sync()
    expect(fake.interactions.select.mock.lastCall?.[0]).toMatchObject({ leafId: 'policy', value: 'version' })
    expect(wrapper.get('[data-test="draft"]').text()).toContain(
      'Vorgehen: Neue Version einführen · Vertragsänderungen: count, warnings, status · Migrationshinweis: CLI zuerst umstellen.'
    )
    expect(sendDisabled(wrapper)).toBe(false)
    await wrapper.get('[data-test="send"]').trigger('click')
    await flushPromises()
    expect(fake.interactions.send).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'send', values: { note: 'CLI zuerst umstellen.', policy: 'version' } })
    )
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
