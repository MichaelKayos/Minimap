// Ticket 17: „Version N“ im Kopf öffnet die Versionshistorie; eine frühere Fassung lässt sich vergleichen und als
// neuer Stand öffnen, eine neuere ist ein Konflikt als Wort. Werte zur erneuten Prüfung stehen als Wort mit Zahl da,
// „Geprüft“ bestätigt sie.
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import InteractionRecheck from '@src/renderer/src/components/interactions/InteractionRecheck.vue'
import InteractionVersions from '@src/renderer/src/components/interactions/InteractionVersions.vue'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { lineDiff } from '@src/shared/util/line-diff'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const T0 = Date.parse('2026-12-20T10:00:00Z')
const item: FrameItem = {
  interactionId: 'i1',
  version: 2,
  sessionId: sid('s1'),
  state: 'pending',
  block: 'choice',
  question: { id: 'optionId', options: [{ id: 'pilot', label: 'Pilotteam' }] },
  draft: 'pilot',
  recheck: ['pilot']
}

afterEach(() => vi.restoreAllMocks())

function mountVersions(restore: () => { version: number } | { reason: 'conflict' }) {
  const api = createFakeApi()
  api.answer(interactions.versions, () => [
    { version: 2, savedAt: T0 + 60_000, current: true },
    { version: 1, savedAt: T0, current: false }
  ])
  api.answer(interactions.compareVersion, () => ({ diff: lineDiff('"label": "Alle"', '"label": "Alle Nutzer"') }))
  const restoreCall = vi.fn(restore)
  api.answer(interactions.restoreVersion, restoreCall)
  const mounted = mountWithApp(InteractionVersions, { props: { item }, api, attach: true })
  const click = async (test: string) => {
    await mounted.wrapper.get(`[data-test="${test}"]`).trigger('click')
    await flushPromises()
  }
  return { ...mounted, click, restoreCall }
}

describe('Versionshistorie im Kopf', () => {
  it('listet die Fassungen, vergleicht eine frühere und öffnet sie als neuen Stand', async () => {
    const { wrapper, click, restoreCall } = mountVersions(() => ({ version: 3 }))
    expect(wrapper.get('[data-test="version-history"]').text()).toBe('Version 2')
    await click('version-history')
    const list = wrapper.get('[data-test="version-list"]').text()
    expect(list).toContain('Version 2')
    expect(list).toContain('Aktuell')
    expect(list).toContain('Version 1')
    await click('version-compare')
    expect(wrapper.find('[aria-label="Version 1 zu Version 2"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Alle Nutzer')
    await click('version-restore')
    expect(restoreCall).toHaveBeenCalledWith({ interactionId: 'i1', version: 1, expected: 2 })
    expect(wrapper.get('[data-test="version-restored"]').text()).toBe('Als Version 3 übernommen')
    wrapper.unmount()
  })

  it('nennt einen Konflikt als Wort und stellt nichts her', async () => {
    const { wrapper, click } = mountVersions(() => ({ reason: 'conflict' }))
    await click('version-history')
    await click('version-restore')
    expect(wrapper.get('[data-test="version-problem"]').text()).toBe('Neuere Version vorhanden')
    expect(wrapper.find('[data-test="version-restored"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('zeigt bei einer Custom-Seite nur die Version und „Im Studio öffnen“ (Ticket 20)', () => {
    const { block: _block, ...custom } = item
    const { wrapper } = mountWithApp(InteractionVersions, { props: { item: custom }, api: createFakeApi() })
    expect(wrapper.find('[data-test="version-history"]').exists()).toBe(false)
    expect(wrapper.get('.frame-version').text()).toBe('Version 2')
    expect(wrapper.get('[data-test="to-studio"]').text()).toBe('Im Studio öffnen')
  })
})

describe('Antworten zur erneuten Prüfung', () => {
  it('nennt die Zahl als Wort und bestätigt mit „Geprüft“', async () => {
    const api = createFakeApi()
    const select = vi.fn(() => ({ ...item, recheck: undefined }) as unknown as FrameItem)
    api.answer(interactions.select, select)
    const { wrapper } = mountWithApp(InteractionRecheck, { props: { item }, api })
    expect(wrapper.get('[data-test="recheck"]').text()).toContain('1 Antwort erneut prüfen')
    await wrapper.get('[data-test="recheck-reviewed"]').trigger('click')
    await flushPromises()
    expect(select).toHaveBeenCalledWith({ interactionId: 'i1', version: 2, reviewed: true })
  })

  it('bleibt ohne Markierung oder bei beantworteter Frage leer', () => {
    const { wrapper } = mountWithApp(InteractionRecheck, {
      props: { item: { ...item, state: 'answered' } },
      api: createFakeApi()
    })
    expect(wrapper.find('[data-test="recheck"]').exists()).toBe(false)
  })
})
