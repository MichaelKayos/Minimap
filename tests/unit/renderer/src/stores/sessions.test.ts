/** Der Sessions-Store folgt der Liste mit ihrem Zähler (technik/149). */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { session } from '../../../builders'
import { fakeApi } from '../../../api-module'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('Zähler der Sessions-Liste (technik/149)', () => {
  it('ein Stand mit älterer revision, der nach einem neueren ankommt, ändert nichts', async () => {
    fakeApi().sessions.list.mockResolvedValue({ revision: 1, sessions: [session({ id: 'antwort' })] })
    const store = useSessionsStore()
    store.follow()
    await flushPromises()
    expect(store.sessions?.map(({ id }) => id)).toEqual(['antwort'])

    fakeApi().emit('sessions.changed', { revision: 3, sessions: [session({ id: 'neu' })] })
    fakeApi().emit('sessions.changed', { revision: 2, sessions: [session({ id: 'alt' })] })

    expect(store.sessions?.map(({ id }) => id)).toEqual(['neu'])
  })
})
it('zeigt native Sessions auch bei ausgefallener Terminal-Liste und behält beide Arten bei Erholung', async () => {
  const api = fakeApi()
  const item = session({ id: 'c80d23f9-41e1-46e6-9375-bdf46fff93be', kind: 'native', status: 'free', location: 'app' })
  api.native.overview.mockResolvedValue({ revision: 1, sessions: [item] })
  api.sessions.list.mockRejectedValue(new Error('CLI'))
  const store = useSessionsStore()
  store.follow()
  await flushPromises()
  expect(store.inRaster).toEqual([item])
  api.emit('sessions.changed', { revision: 2, sessions: [session({ id: 'alt' })] })
  expect(store.sessions?.map((row) => row.id)).toEqual([item.id, 'alt'])
})
