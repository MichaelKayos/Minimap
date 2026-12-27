import { flushPromises } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'
import StudioView from '@src/renderer/src/components/browser/StudioView.vue'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useStudioDesignSystemsStore } from '@src/renderer/src/stores/studio-design-systems'
import { useStudioNotesStore } from '@src/renderer/src/stores/studio-notes'
import { browser } from '@src/shared/contract/browser'
import { emptyDesignSystems } from '@src/shared/studio/design-systems-model'
import { emptyNotes } from '@src/shared/studio/note'
import type { StudioEntry } from '@src/shared/studio/model'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { preloadStudioTabs } from '@tests/support/studio-tabs'

// Die Reiter der Assistenten laden erst beim Zeigen (erweiterungen/31).
beforeAll(preloadStudioTabs)

const portal = 'ds-01m9ka00000000000a'
const recordId = 'pr-01m9k000000000000a'
const preview = { kind: 'file', path: `.minimap/studio/design-systems/${portal}/preview.html` } as const

const record: StudioEntry = {
  kind: 'editable',
  file: `.minimap/studio/prototypes/${recordId}.json`,
  version: 'v1',
  id: recordId,
  name: 'Kundenportal',
  createdAt: '2026-12-18T09:00:00.000Z',
  source: preview,
  prototypeKind: 'design-system',
  designSystem: { id: portal, guidanceHash: null },
  openNotes: 1
}

async function mountDesignSystem(hasPreview: boolean) {
  const api = createFakeApi()
  api.answer(browser.save, () => true)
  api.answer(browser.restore, () => ({ tabs: [], active: 0, draft: null }))
  api.answer(browser.openTab, () => ({ documentEpoch: 1 }))
  const mounted = mountWithApp(StudioView, { api, attach: true, stubs: { GuestSurface: true } })
  useBrowserTabsStore().follow()
  // Breit genug für Seite, Spalte und rechte Leiste (N6).
  useSidebarStore().windowWidth = 1600
  useStudioStore().snapshot = { revision: 2, prototypes: [record], problems: [], unset: [] }
  useStudioDesignSystemsStore().snapshot = {
    ...emptyDesignSystems(3),
    systems: [{ id: portal, folder: `.minimap/studio/design-systems/${portal}`, name: 'Kundenportal', hasPreview }]
  }
  useStudioNotesStore().snapshot = {
    ...emptyNotes(1),
    notes: [
      {
        kind: 'editable',
        file: 'an-01m9j631vryj1tbam6.md',
        version: 'v',
        id: 'an-01m9j631vryj1tbam6',
        prototype: recordId,
        createdAt: '2026-12-18T09:00:00Z',
        revision: 1,
        route: '/preview.html',
        viewport: { width: 1440, height: 900 },
        review: 'open',
        comment: 'Abstand zu klein'
      }
    ]
  }
  useStudioStore().open(recordId)
  await flushPromises()
  useStudioNotesStore().filter.scope = 'prototype'
  await flushPromises()
  return { ...mounted, api }
}

describe('Designsystem als Tab der Studio-Ansicht (design-systems/07, D7, D9, D29)', () => {
  it('nennt den Tab nach dem Prototyp, solange die Seite keinen Titel hat', async () => {
    const { wrapper } = await mountDesignSystem(true)
    expect(wrapper.find('[data-tab]').text()).toContain('Kundenportal')
    expect(wrapper.find('[data-tab]').text()).not.toContain('preview.html')
  })

  it('öffnet die Datei des Designsystems mit ihrer Musterseite, mit Leiste und der Spalte mit zwei Reitern', async () => {
    const { wrapper, api } = await mountDesignSystem(true)
    expect(api.browser.openTab).toHaveBeenCalledWith(expect.objectContaining({ source: preview }))
    expect(useBrowserTabsStore().active?.prototypeId).toBe(recordId)
    expect(wrapper.find('[data-design-system-bar] .name').text()).toBe('Kundenportal')
    expect(wrapper.findComponent({ name: 'GuestSurface' }).exists()).toBe(true)
    expect(wrapper.find('[data-specimen-missing]').exists()).toBe(false)
    const column = wrapper.find('[data-design-system-column]')
    expect(column.findAll('[role="tab"]').map((tab) => tab.text())).toEqual(['Rückmeldungen (1)', 'Prototypen (0)'])
    // Rückmeldungen und Aufträge wie an jedem Prototyp (D9).
    expect(column.find('[data-note-row]').text()).toContain('Abstand zu klein')
    expect(column.find('[data-handoff-create]').exists()).toBe(true)
  })

  it('zeigt ohne preview.html „Musterseite fehlt“ statt der Seite', async () => {
    const { wrapper } = await mountDesignSystem(false)
    expect(wrapper.find('[data-specimen-missing]').text()).toContain('Musterseite fehlt')
    expect(wrapper.find('[data-start-session]').text()).toBe('Session starten …')
    expect(wrapper.findComponent({ name: 'GuestSurface' }).exists()).toBe(false)
  })
})
