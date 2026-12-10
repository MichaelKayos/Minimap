import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { contract } from '../../../../../src/shared/contract'
import { useEnvironmentStore } from '../../../../../src/renderer/src/stores/environment'

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
})

describe('Umgebung dieses Fensters (technik/138)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('fragt den Hauptprozess einmal und teilt die Antwort', async () => {
    const found = { name: 'Minimap', path: '/p/Minimap' }
    api.answer(contract.app.environment, () => found)
    const store = useEnvironmentStore()
    const [first, second] = await Promise.all([store.load(), store.load()])
    expect(await store.load()).toBe(first)
    expect([first, second]).toEqual([found, found])
    expect(store.environment).toEqual(found)
    expect(api.app.environment).toHaveBeenCalledTimes(1)
  })

  it('fragt nach einem Fehler neu', async () => {
    api.app.environment.mockRejectedValueOnce(new Error('nicht bereit')).mockResolvedValueOnce(null)
    const store = useEnvironmentStore()
    await expect(store.load()).rejects.toThrow('nicht bereit')
    expect(await store.load()).toBeNull()
    expect(api.app.environment).toHaveBeenCalledTimes(2)
  })
})
