import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import StudioView from '@src/renderer/src/components/browser/StudioView.vue'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useStudioDesignSystemsStore } from '@src/renderer/src/stores/studio-design-systems'
import { absolutePath } from '@src/shared/brands'
import { browser } from '@src/shared/contract/browser'
import { emptyDesignSystems, type DesignSystemsSnapshot } from '@src/shared/studio/design-systems-model'
import type { StudioEntry } from '@src/shared/studio/model'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { preloadStudioTabs } from '@tests/support/studio-tabs'

// Die Reiter der Assistenten laden erst beim Zeigen (erweiterungen/31).
beforeAll(preloadStudioTabs)

const portal = 'ds-01m9ka00000000000a'
const marketing = 'ds-01m9ka00000000000b'
const recordId = 'pr-01m9k000000000000a'

const record: StudioEntry = {
  kind: 'editable',
  file: `.minimap/studio/prototypes/${recordId}.json`,
  version: 'v1',
  id: recordId,
  name: 'Kundenportal',
  createdAt: '2026-12-18T09:00:00.000Z',
  source: { kind: 'file', path: `.minimap/studio/design-systems/${portal}/preview.html` },
  prototypeKind: 'design-system',
  designSystem: { id: portal, guidanceHash: null },
  openNotes: 0
}

const system = (id: string, name: string) => ({
  id,
  folder: `.minimap/studio/design-systems/${id}`,
  name,
  hasPreview: true
})

let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
})

async function overview(state: Partial<DesignSystemsSnapshot>) {
  const api = createFakeApi()
  api.answer(browser.save, () => true)
  api.answer(browser.restore, () => ({ tabs: [], active: 0, draft: null }))
  api.answer(browser.openTab, () => ({ documentEpoch: 1 }))
  const mounted = mountWithApp(StudioView, { api, attach: true, stubs: { GuestSurface: true } })
  unmount = () => mounted.wrapper.unmount()
  useBrowserTabsStore().follow()
  useEnvironmentStore().environment = { name: 'Projekt', path: absolutePath('/projekt') }
  useStudioStore().snapshot = { revision: 2, prototypes: [record], problems: [], unset: [] }
  useStudioDesignSystemsStore().snapshot = { ...emptyDesignSystems(3), ...state }
  await flushPromises()
  return mounted
}

describe('Designsysteme in der Studio-Übersicht (design-systems/05, D14, D39)', () => {
  it('zeigt ohne offenen Tab denselben Abschnitt wie die Seitenleiste: Standard zuerst, mit „Standard“', async () => {
    const { wrapper } = await overview({
      default: portal,
      systems: [system(marketing, 'Marketing'), system(portal, 'Kundenportal')]
    })
    const section = wrapper.find('.state-card [data-design-systems-overview]')
    expect(section.exists()).toBe(true)
    expect(section.find('h2, h3').text()).toBe('Designsysteme')
    const rows = section.findAll('[data-studio-design-system]')
    expect(rows.map((row) => row.find('.name').text())).toEqual(['Kundenportal', 'Marketing'])
    expect(rows[0]!.text()).toContain('Standard')
  })

  it('öffnet ein Designsystem mit Klick als Tab', async () => {
    const { wrapper } = await overview({ default: portal, systems: [system(portal, 'Kundenportal')] })
    const open = vi.spyOn(useStudioStore(), 'open').mockImplementation(() => undefined)
    await wrapper.find('[data-design-systems-overview] [data-studio-design-system]').trigger('click')
    expect(open).toHaveBeenCalledWith(recordId)
  })

  it('bleibt aufgeklappt, auch wenn der Abschnitt in der Seitenleiste zugeklappt ist', async () => {
    const { wrapper } = await overview({ default: portal, systems: [system(portal, 'Kundenportal')] })
    useStudioDesignSystemsStore().collapsed = true
    await flushPromises()
    const section = wrapper.find('[data-design-systems-overview]')
    expect(section.find('[data-design-systems-toggle]').exists()).toBe(false)
    expect(section.findAll('[data-studio-design-system]')).toHaveLength(1)
  })

  it('ohne Designsysteme bietet die Übersicht „Designsystem hinzufügen“ an, das Menü des Plus', async () => {
    const { wrapper } = await overview({ systems: [] })
    const section = wrapper.find('[data-design-systems-overview]')
    await section.find('[data-design-systems-empty]').trigger('click')
    await flushPromises()
    const labels = [...document.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent?.trim())
    expect(labels.length).toBeGreaterThan(0)
  })

  it('mit offenem Tab steht der Abschnitt nicht im Hauptbereich', async () => {
    const { wrapper } = await overview({ default: portal, systems: [system(portal, 'Kundenportal')] })
    useStudioStore().open(recordId)
    await flushPromises()
    expect(wrapper.find('[data-design-systems-overview]').exists()).toBe(false)
  })
})
