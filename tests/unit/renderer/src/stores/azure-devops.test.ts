import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useAzureDevOpsStore } from '@src/renderer/src/stores/azure-devops'
import { azureDevOps } from '@src/shared/contract/azure-devops'
import type { ConnectionState } from '@src/shared/azure-devops/state'
import { useFakeApi } from '@tests/unit/api-module'
import { createFakeApi } from '@tests/unit/fake-api'

const nord = { organization: 'nordlicht', project: 'Nordlicht App' }
const connected: ConnectionState = { kind: 'connected', connection: nord }

beforeEach(() => setActivePinia(createPinia()))

describe('Store der Verbindung zu Azure DevOps (azure-devops/02)', () => {
  it('während einer eigenen Prüfung liest und ändert er nicht noch einmal', async () => {
    const api = useFakeApi(createFakeApi())
    let end!: () => void
    api.answer(azureDevOps.connect, () => new Promise((done) => (end = () => done({ value: connected }))))
    const store = useAzureDevOpsStore()
    const running = store.connect(nord)
    expect(store.state).toEqual({ kind: 'checking', connection: nord })
    await store.refresh()
    await store.connect(nord)
    await store.disconnect(nord)
    expect(api.azureDevOps.state).not.toHaveBeenCalled()
    expect(api.azureDevOps.connect).toHaveBeenCalledOnce()
    expect(api.azureDevOps.disconnect).not.toHaveBeenCalled()
    end()
    await running
    expect(store.state).toEqual(connected)
    expect(store.connection).toEqual(nord)
  })

  it('eine ältere Antwort überschreibt den neuen Stand nicht', async () => {
    const api = useFakeApi(createFakeApi())
    let late!: (state: ConnectionState) => void
    api.answer(azureDevOps.state, () => new Promise((done) => (late = done)))
    api.answer(azureDevOps.connect, () => ({ value: connected }))
    const store = useAzureDevOpsStore()
    const reading = store.refresh()
    await store.connect(nord)
    late({ kind: 'none' })
    await reading
    expect(store.state).toEqual(connected)
  })

  it('bricht die Prüfung eines anderen Fensters ab und liest den Stand danach', async () => {
    const api = useFakeApi(createFakeApi())
    let state: ConnectionState = { kind: 'checking', connection: nord }
    api.answer(azureDevOps.state, () => state)
    api.answer(azureDevOps.cancel, () => void (state = { kind: 'none' }))
    const store = useAzureDevOpsStore()
    await store.refresh()
    await store.cancel()
    expect(store.state).toEqual({ kind: 'none' })
    expect(store.connection).toBeUndefined()
  })

  it('scheitert die Anfrage selbst, gilt Azure DevOps als nicht erreichbar', async () => {
    const api = useFakeApi(createFakeApi())
    api.answer(azureDevOps.connect, () => Promise.reject(new Error('zu')))
    const store = useAzureDevOpsStore()
    await store.connect(nord)
    expect(store.reason).toBe('unavailable')
    expect(store.state).toEqual({ kind: 'none' })
  })
})
