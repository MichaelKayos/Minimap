// agent-driven-interactions/63: Fassung im Prüftab, „Übernehmen“ erst nach Rückfrage, Grund als Wort.
import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import DevVersionOffer from '@src/renderer/src/components/browser/DevVersionOffer.vue'
import { useStudioDevStore } from '@src/renderer/src/stores/studio-dev'
import { studioDev } from '@src/shared/contract/studio-dev'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const prototypeId = 'pr-01m9fht620fjwa6c2v'

it('nennt die Fassung, fragt vor dem Übernehmen nach und zeigt einen Grund als Wort', async () => {
  const api = createFakeApi()
  api.answer(studioDev.adopt, () => ({ reason: 'changed' }))
  const { wrapper } = mountWithApp(DevVersionOffer, { api, props: { prototypeId, version: 2 } })
  useStudioDevStore().candidates.set(prototypeId, 2)
  await flushPromises()
  expect(wrapper.text()).toContain('Fassung 2 im Prüftab')
  await wrapper.get('button').trigger('click')
  expect(wrapper.text()).toContain('Fassung 2 übernehmen?')
  expect(api.studioDev.adopt).not.toHaveBeenCalled()
  await wrapper.get('button.primary').trigger('click')
  await flushPromises()
  expect(api.studioDev.adopt).toHaveBeenCalledWith({ prototypeId, version: 2 })
  expect(wrapper.text()).toContain('Fassung inzwischen geändert')
})
