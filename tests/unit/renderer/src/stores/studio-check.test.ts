import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope, type EffectScope } from 'vue'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { studioCheck } from '@src/shared/contract/studio-check'
import type { CheckTabState } from '@src/shared/studio/check-tab'
import { useStudioCheckStore } from '@src/renderer/src/stores/studio-check'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'

const active: CheckTabState = { session: 's1', tabId: 't1', scope: 'observe', state: 'active', expiresAt: 900_000 }

let api: FakeApi
let scope: EffectScope

beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
  scope = effectScope()
})

afterEach(() => scope.stop())

describe('Prüftab-Freigabe im Fenster (design-studio/20)', () => {
  it('liest beim Folgen den Stand des Fensters und übernimmt danach jede Änderung', async () => {
    api.answer(studioCheck.show, () => active)
    const store = useStudioCheckStore()
    scope.run(() => store.follow())
    await flushPromises()
    expect(store.state).toEqual(active)

    api.emit('studioCheck.changed', { ...active, state: 'ended', end: 'revoked' })
    expect(store.state).toMatchObject({ state: 'ended', end: 'revoked' })
  })
})
