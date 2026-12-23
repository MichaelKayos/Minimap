// Ticket 58, Q89: Änderungsfolgen als Baustein im App-Rahmen ohne Gast. Kein Ausgangspunkt vorausgewählt, die
// Prüfbereiche nur unter erreichbaren Elementen mit Statuswort, ein Wechsel vom Parser zum Dashboard entfernt nicht
// erreichbare Bereiche aus Entwurf und Vorschau, und gesendet wird erst mit einer gültigen Auswahl. Nichts startet Tests.
import impact from '@fixtures/agent-driven-interactions/quick/impact.json'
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

function impactItem(values?: ComposeValues): FrameItem {
  const frame = quickFrameOf(impact.example.content)!
  return {
    interactionId: 'i-impact',
    version: 1,
    sessionId: sid('s1'),
    state: 'pending',
    block: 'impact',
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
    if ('values' in input) values = input.values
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
const testRows = (wrapper: Mounted['wrapper']) =>
  wrapper
    .findAll('[data-test="impact-tests"] label')
    .map((row) => `${row.get('.label').text()} ${row.get('.description').text()}`)

describe('Baustein impact im App-Rahmen', () => {
  it('zeigt die Abhängigkeiten ohne Ausgangspunkt und ohne Prüfbereiche; senden geht nicht', async () => {
    const { wrapper, api: fake } = mountFrame(impactItem())
    await flushPromises()
    expect(wrapper.get('.frame-surface').attributes('aria-label')).toBe('Änderungsfolgen')
    expect((wrapper.get('[data-test="impact-root"]').element as HTMLSelectElement).value).toBe('')
    expect(wrapper.findAll('[data-test="impact-node"]')).toHaveLength(5)
    expect(wrapper.findAll('[data-test="impact-node"][aria-pressed="true"]')).toHaveLength(0)
    expect(wrapper.find('[data-test="impact-tests"]').exists()).toBe(false)
    expect(sendDisabled(wrapper)).toBe(true)
    expect(fake.interactions.select).not.toHaveBeenCalled()
  })

  it('wählt den Parser, markiert Prüfbereiche und entfernt beim Wechsel zum Dashboard nicht erreichbare', async () => {
    const { wrapper, api: fake, sync } = mountFrame(impactItem())
    await flushPromises()
    await wrapper.get('[data-test="impact-root"]').setValue('parser')
    await sync()
    expect(fake.interactions.select.mock.lastCall?.[0]).toMatchObject({ values: { rootId: 'parser', testIds: [] } })
    expect(testRows(wrapper)).toEqual([
      'CSV-Parser Ausgangspunkt',
      'Importvorschau Möglicherweise betroffen · direkt',
      'Hintergrundimport Möglicherweise betroffen · direkt',
      'Wochenbericht Möglicherweise betroffen · indirekt, 2 Schritte',
      'Dashboard Möglicherweise betroffen · indirekt, 2 Schritte'
    ])
    expect(wrapper.get('[data-test="block-impact"]').text()).not.toMatch(/fehlerhaft|bestätigt/i)
    expect(sendDisabled(wrapper)).toBe(true)
    for (const id of ['preview', 'report', 'dashboard']) {
      await wrapper.get(`[data-test="impact-tests"] input[value="${id}"]`).setValue(true)
      await sync()
    }
    expect(wrapper.get('[data-test="draft"]').text()).toContain(
      'Änderung an: CSV-Parser · Prüfbereiche: Importvorschau, Wochenbericht, Dashboard'
    )
    expect(sendDisabled(wrapper)).toBe(false)

    await wrapper.get('[data-impact-node="dashboard"]').trigger('click')
    await sync()
    expect(fake.interactions.select.mock.lastCall?.[0]).toMatchObject({
      values: { rootId: 'dashboard', testIds: ['dashboard'] }
    })
    expect(testRows(wrapper)).toEqual(['Dashboard Ausgangspunkt'])
    expect(wrapper.get('[data-impact-node="parser"]').text()).toContain('Nicht erreichbar')
    expect(wrapper.get('[data-test="draft"]').text()).toContain('Änderung an: Dashboard · Prüfbereiche: Dashboard')

    await wrapper.get('[data-test="impact-tests"] input[value="dashboard"]').setValue(false)
    await sync()
    expect(wrapper.get('[data-test="draft"]').text()).toContain('Prüfbereiche: Nicht gesetzt')
    expect(sendDisabled(wrapper)).toBe(true)
    await wrapper.get('[data-test="impact-tests"] input[value="dashboard"]').setValue(true)
    await sync()
    await wrapper.get('[data-test="send"]').trigger('click')
    await flushPromises()
    expect(fake.interactions.send).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'send', values: { rootId: 'dashboard', testIds: ['dashboard'] } })
    )
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
