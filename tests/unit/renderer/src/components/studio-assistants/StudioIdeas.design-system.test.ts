import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import StudioPanel from '@src/renderer/src/components/studio/StudioPanel.vue'
import { useStudioDesignSystemsStore } from '@src/renderer/src/stores/studio-design-systems'
import { contract } from '@src/shared/contract'
import type { IdeaVersion } from '@src/shared/contract/ideation'
import { IDEA_DESIGN_LIMIT_BYTES } from '@src/shared/studio/design-system'
import { emptyDesignSystems, type DesignSystemsSnapshot } from '@src/shared/studio/design-systems-model'
import { mountWithApp } from '@tests/unit/mount'
import { preloadStudioTabs } from '@tests/support/studio-tabs'

// Die Reiter der Assistenten laden erst beim Zeigen (erweiterungen/31).
beforeAll(preloadStudioTabs)

const ds = (n: number) => `ds-01m9ka00000000000${String.fromCharCode(97 + n)}`
const idea = 'Mehrere Rechnungen auf einmal zahlen'
const first: IdeaVersion = {
  id: '00000000-0000-4000-8000-000000000001',
  idea,
  designSystem: ds(0),
  path: '.minimap/studio/ideas/00000000-0000-4000-8000-000000000001/index.html',
  createdAt: '2026-12-18T09:00:01.000Z'
}

function snapshot(bytes = 1000): DesignSystemsSnapshot {
  const system = (n: number, name: string, designBytes = 1000) => ({
    id: ds(n),
    folder: `.minimap/studio/design-systems/${ds(n)}`,
    name,
    hasPreview: true,
    designBytes
  })
  return {
    ...emptyDesignSystems(5),
    default: ds(1),
    systems: [system(0, 'Marketing'), system(1, 'Kundenportal', bytes), system(2, 'Admin')]
  }
}

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function setup(state = snapshot()) {
  const { wrapper, api } = mountWithApp(StudioPanel, { attach: true })
  mounted = wrapper
  api.answer(contract.studio.create, () => ({ ok: true }))
  api.answer(contract.browser.restore, () => ({ tabs: [], active: 0, draft: null }))
  api.answer(contract.browser.openTab, () => ({ documentEpoch: 1 }))
  api.answer(contract.browser.save, () => true)
  api.answer(contract.ideation.history, () => ({ versions: [] }))
  api.answer(contract.ideation.start, () => ({ id: first.id }))
  api.answer(contract.ideation.generate, () => first)
  // Einstieg und Ideen sind Reiter der Assistenten und laden erst beim Zeigen (erweiterungen/31).
  await vi.waitFor(() => wrapper.get('[data-idea-open]'))
  await wrapper.get('[data-idea-open]').trigger('click')
  await flushPromises()
  useStudioDesignSystemsStore().snapshot = state
  await flushPromises()
  const select = () => wrapper.get<HTMLSelectElement>('[data-idea-design-system]')
  await vi.waitFor(() => select())
  const options = () => select().findAll('option')
  return { wrapper, api, select, options }
}

describe('Ideenschritt mit Designsystem (design-systems/11, D12, D19)', () => {
  it('Standard vorbelegt und zuerst, dann nach Namen, „Keins“ am Ende', async () => {
    const { select, options } = await setup()
    expect(options().map((option) => option.text())).toEqual(['Kundenportal (Standard)', 'Admin', 'Marketing', 'Keins'])
    expect(select().element.selectedIndex).toBe(0)
  })

  it('sendet die Wahl, auch „Keins“, und verknüpft die Fassung mit ihrem Designsystem', async () => {
    const { wrapper, api, select } = await setup()
    await wrapper.get('[data-idea-input]').setValue(idea)
    await select().setValue(ds(0))
    await wrapper.get('[data-idea-submit]').trigger('click')
    await flushPromises()
    expect(api.ideation.start).toHaveBeenCalledWith({ idea, research: false, designSystem: ds(0) })
    expect(api.studio.create).toHaveBeenCalledWith(
      expect.objectContaining({ source: { kind: 'file', path: first.path }, designSystem: ds(0) })
    )
  })

  it('„Keins“ geht als null hinaus', async () => {
    const { wrapper, api, select } = await setup()
    await wrapper.get('[data-idea-input]').setValue(idea)
    select().element.selectedIndex = 3
    await select().trigger('change')
    await wrapper.get('[data-idea-submit]').trigger('click')
    await flushPromises()
    expect(api.ideation.start).toHaveBeenCalledWith({ idea, research: false, designSystem: null })
  })

  it('über 24 KB „Designsystem zu groß (n / 24 KB)“ und kein Erzeugen', async () => {
    const { wrapper, api } = await setup(snapshot(IDEA_DESIGN_LIMIT_BYTES + 1))
    await wrapper.get('[data-idea-input]').setValue(idea)
    expect(wrapper.get('[data-idea-design-problem]').text()).toBe('Designsystem zu groß (25 / 24 KB)')
    expect(wrapper.get('[data-idea-submit]').attributes('disabled')).toBeDefined()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.ideation.start).not.toHaveBeenCalled()
  })

  it('genau 24 KB gehen', async () => {
    const { wrapper } = await setup(snapshot(IDEA_DESIGN_LIMIT_BYTES))
    await wrapper.get('[data-idea-input]').setValue(idea)
    expect(wrapper.find('[data-idea-design-problem]').exists()).toBe(false)
    expect(wrapper.get('[data-idea-submit]').attributes('disabled')).toBeUndefined()
  })

  it('ein Designsystem mit ungültigen Tokens ist nicht wählbar und zeigt sein Wort', async () => {
    const state = snapshot()
    state.systems[1] = { ...state.systems[1]!, invalid: 'missing-colors' }
    const { wrapper, options } = await setup(state)
    expect(options()[0]!.text()).toBe('Kundenportal (Standard) · Tokens ungültig')
    expect(options()[0]!.attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-idea-design-problem]').text()).toBe('Tokens ungültig')
  })
})
