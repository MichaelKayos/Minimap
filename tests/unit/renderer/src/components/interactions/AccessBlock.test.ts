// Ticket 57, Q89: Rechtevorschläge als Baustein im App-Rahmen ohne Gast. Jede Zelle ist eine native Auswahl mit
// eindeutiger Beschriftung aus Rolle und Ressource, Vorgabe kein Zugriff; Sortieren ändert keine Zuordnung, und ein
// Zugriff ohne Begründung sperrt das Senden. Gesendet werden nur die bestätigten Werte.
import access from '@fixtures/agent-driven-interactions/quick/access.json'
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

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    }
  )
  vi.stubGlobal('matchMedia', () => ({ addEventListener: () => {}, removeEventListener: () => {} }))
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function accessItem(values?: ComposeValues): FrameItem {
  const frame = quickFrameOf(access.example.content)!
  return {
    interactionId: 'i-access',
    version: 1,
    sessionId: sid('s1'),
    state: 'pending',
    block: 'access',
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
const cell = (wrapper: Mounted['wrapper'], key: string) => wrapper.get(`[data-cell="${key}"]`)

describe('Baustein access im App-Rahmen', () => {
  it('zeigt eine Tabelle mit eindeutig beschrifteten Zellen, alle ohne Zugriff, und sendet noch nichts', async () => {
    const { wrapper, api: fake } = mountFrame(accessItem())
    await flushPromises()
    expect(wrapper.get('.frame-surface').attributes('aria-label')).toBe('Berechtigungen')
    expect(wrapper.get('[data-test="access-proposal"]').text()).toBe('Vorschlag · nicht angewendet')
    const region = wrapper.get('[data-test="access-matrix"]')
    expect(region.attributes('tabindex')).toBe('0')
    expect(region.findAll('thead th[scope="col"]').map((th) => th.text())).toEqual([
      'Ressource · Wie vorgeschlagen',
      'Team',
      'Gast'
    ])
    expect(region.findAll('tbody th[scope="row"]').map((th) => th.text())).toEqual([
      'Statistik',
      'Rohdaten',
      'Protokoll'
    ])
    const selects = region.findAll('select')
    const labels = selects.map((select) => select.attributes('aria-label'))
    expect(labels).toHaveLength(6)
    expect(new Set(labels).size).toBe(6)
    expect(labels).toContain('Gast · Rohdaten')
    expect(selects.map((select) => (select.element as HTMLSelectElement).value)).toEqual(Array(6).fill('none'))
    expect(wrapper.find('[data-test="access-reason-state"]').exists()).toBe(false)
    expect(sendDisabled(wrapper)).toBe(true)
    expect(fake.interactions.select).not.toHaveBeenCalled()
  })

  it('verlangt für den Zugriff von Gästen auf Rohdaten eine Begründung, erst dann geht der Vorschlag raus', async () => {
    const { wrapper, api: fake, sync } = mountFrame(accessItem())
    await flushPromises()
    await cell(wrapper, 'guest/raw').setValue('read')
    await sync()
    expect(fake.interactions.select).toHaveBeenCalledWith(
      expect.objectContaining({ leafId: 'grants', value: ['none', 'none', 'none', 'none', 'read', 'none'] })
    )
    expect(wrapper.get('[data-test="access-reason-state"]').text()).toBe('Begründung nötig')
    expect(sendDisabled(wrapper)).toBe(true)
    await wrapper.get('[data-field="reason"] textarea').setValue('Stichprobe prüfen')
    await sync()
    expect(wrapper.get('[data-test="access-reason-state"]').text()).toBe('Begründet')
    expect(sendDisabled(wrapper)).toBe(false)
    expect(wrapper.get('[data-test="draft"]').text()).toContain('Kein Zugriff 5 · Lesen 1')
    await wrapper.get('[data-test="send"]').trigger('click')
    await flushPromises()
    expect(fake.interactions.send).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'send',
        values: { grants: ['none', 'none', 'none', 'none', 'read', 'none'], reason: 'Stichprobe prüfen' }
      })
    )
  })

  it('sortiert nach Namen, ohne eine Zelle einer anderen Rolle oder Ressource zuzuordnen', async () => {
    const { wrapper, api: fake, sync } = mountFrame(accessItem())
    await flushPromises()
    await wrapper.get('[data-test="access-order"]').trigger('click')
    expect(wrapper.get('[data-test="access-order"]').text()).toBe('Ressource · Nach Name')
    expect(wrapper.get('thead th').attributes('aria-sort')).toBe('ascending')
    expect(wrapper.findAll('tbody tr').map((row) => row.attributes('data-resource'))).toEqual(['log', 'raw', 'summary'])
    await wrapper.get('tbody tr select').setValue('write')
    await sync()
    expect(fake.interactions.select).toHaveBeenLastCalledWith(
      expect.objectContaining({ leafId: 'grants', value: ['none', 'none', 'write', 'none', 'none', 'none'] })
    )
    expect(wrapper.get('tbody tr select').attributes('aria-label')).toBe('Team · Protokoll')
    expect(
      wrapper
        .findAll('select')
        .map((select) => select.attributes('data-cell'))
        .sort()
    ).toEqual(['guest/log', 'guest/raw', 'guest/summary', 'team/log', 'team/raw', 'team/summary'])
  })

  it('sperrt alle Zellen, wenn die Frage nicht mehr offen ist', async () => {
    const { wrapper } = mountFrame({ ...accessItem(), state: 'closed' })
    await flushPromises()
    expect(wrapper.findAll('select').every((select) => select.attributes('disabled') !== undefined)).toBe(true)
  })
})
