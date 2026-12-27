import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useAzureBacklogStore } from '@src/renderer/src/stores/azure-backlog'
import type { BacklogState } from '@src/shared/azure-devops/backlog'
import { azureDevOps } from '@src/shared/contract/azure-devops'
import { useFakeApi } from '@tests/unit/api-module'
import { createFakeApi } from '@tests/unit/fake-api'

const none: BacklogState = { items: 0, edited: 0 }
const running: BacklogState = { ...none, running: { done: 0, total: 5 } }

beforeEach(() => setActivePinia(createPinia()))

describe('Store des Backlogs aus Azure DevOps (azure-devops/03, 04)', () => {
  it('eine ältere Antwort überschreibt den gemeldeten Stand nicht', async () => {
    const api = useFakeApi(createFakeApi())
    let late!: (state: BacklogState) => void
    api.answer(azureDevOps.backlog, () => new Promise((done) => (late = done)))
    const store = useAzureBacklogStore()
    store.follow()
    const reading = store.refresh()
    api.emit('azureDevOps.backlogChanged', running)
    late(none)
    await reading
    expect(store.state).toEqual(running)
  })

  it('läuft schon ein Abruf, fragt er nicht; kennt ihn nur der Hauptprozess, zeigt er dessen Stand ohne Grund', async () => {
    const api = useFakeApi(createFakeApi())
    api.answer(azureDevOps.backlog, () => running)
    api.answer(azureDevOps.fetch, () => ({ reason: 'fetching' }))
    const store = useAzureBacklogStore()
    await store.fetch()
    expect(store.reason).toBeUndefined()
    expect(store.running).toEqual({ done: 0, total: 5 })
    await store.fetch()
    expect(api.azureDevOps.fetch).toHaveBeenCalledOnce()
  })

  it('scheitert die Anfrage selbst, gilt Azure DevOps als nicht erreichbar und nichts läuft mehr', async () => {
    const api = useFakeApi(createFakeApi())
    api.answer(azureDevOps.backlog, () => none)
    api.answer(azureDevOps.fetch, () => Promise.reject(new Error('zu')))
    const store = useAzureBacklogStore()
    await store.fetch()
    expect(store.reason).toBe('unavailable')
    expect(store.running).toBeUndefined()
  })

  it('kommt die Antwort auf die Rückfrage nicht an, endet der Abruf ohne Überschreiben', async () => {
    const api = useFakeApi(createFakeApi())
    api.answer(azureDevOps.backlog, () => none)
    api.answer(azureDevOps.answerOverwrite, () => Promise.reject(new Error('zu')))
    const store = useAzureBacklogStore()
    await store.answer('frage-1', 'overwrite')
    expect(api.azureDevOps.cancelFetch).toHaveBeenCalledOnce()
    expect(store.question).toBeUndefined()
  })
})
