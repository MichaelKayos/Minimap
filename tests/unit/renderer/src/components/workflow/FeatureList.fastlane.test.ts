/** „Fastlane“ an der Feature-Zeile (workflows/87): das Wort, das ⋯-Menü und ein gescheitertes Schreiben. */
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import FeatureRows from '@src/renderer/src/components/workflow/FeatureRows.vue'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import type { Feature } from '@src/shared/workflow/model'
import { feature, snapshot } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'

let close = () => {}
afterEach(() => close())

async function show(fields: Partial<Feature> = {}) {
  const alpha = feature({ id: 'alpha', title: 'Alpha', ...fields })
  const shown = mountWithApp(FeatureRows, { attach: true, props: { features: [alpha], stats: new Map() } })
  close = () => shown.wrapper.unmount()
  useWorkflowStateStore().snapshot = snapshot({ features: [alpha] })
  shown.api.workflow.setFeatureFastlane.mockResolvedValue([{ feature: 'alpha', result: { kind: 'saved' } }])
  await flushPromises()
  const entry = async () => {
    await shown.wrapper.get('.row-more').trigger('click')
    await flushPromises()
    return document.querySelector<HTMLElement>('[data-command$="-fastlane"]')
  }
  return { ...shown, entry, badge: () => shown.wrapper.find('.feature-row .quiet-badge') }
}

describe('Fastlane an der Feature-Zeile', () => {
  it('markiert über das Menü; das Wort steht sofort an der Zeile', async () => {
    const { api, entry, badge } = await show()
    expect(badge().exists()).toBe(false)
    const item = await entry()
    expect(item?.textContent).toContain('Als Fastlane markieren')
    item?.click()
    await flushPromises()
    expect(api.workflow.setFeatureFastlane).toHaveBeenCalledWith({ fastlane: true, features: ['alpha'] })
    expect(badge().text()).toBe('Fastlane')
  })

  it('hebt sie über das Menü auf', async () => {
    const { api, entry, badge } = await show({ fastlane: true })
    expect(badge().text()).toBe('Fastlane')
    const item = await entry()
    expect(item?.textContent).toContain('Fastlane aufheben')
    item?.click()
    await flushPromises()
    expect(api.workflow.setFeatureFastlane).toHaveBeenCalledWith({ fastlane: false, features: ['alpha'] })
    expect(badge().exists()).toBe(false)
  })

  it('nennt den Grund, wenn das Schreiben scheitert, und zeigt den gespeicherten Stand', async () => {
    const { api, entry, badge } = await show()
    api.workflow.setFeatureFastlane.mockResolvedValue([
      { feature: 'alpha', result: { kind: 'refused', reason: 'gone' } }
    ])
    ;(await entry())?.click()
    await flushPromises()
    expect(badge().exists()).toBe(false)
    expect(useNoticesStore().notice?.text).toBe('Dieses Feature gibt es nicht mehr.')
  })

  it('fehlt an einem eingestellten Feature, im Menü und als Wort', async () => {
    const { entry, wrapper } = await show({ sunset: true, fastlane: true })
    expect(await entry()).toBeNull()
    expect(wrapper.get('.feature-row').text()).not.toContain('Fastlane')
  })
})
