import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useEnvironmentStore } from '../../../../../src/renderer/src/stores/environment'

const api = vi.hoisted(() => ({ app: { environment: vi.fn() } }))
vi.mock('../../../../../src/renderer/src/app/api', () => ({ api }))

describe('Umgebung dieses Fensters (technik/138)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    api.app.environment.mockReset()
  })

  it('fragt den Hauptprozess einmal und teilt die Antwort', async () => {
    const found = { name: 'Minimap', path: '/p/Minimap' }
    api.app.environment.mockResolvedValue(found)
    const store = useEnvironmentStore()
    const [first, second] = await Promise.all([store.load(), store.load()])
    expect(await store.load()).toBe(found)
    expect([first, second]).toEqual([found, found])
    expect(store.environment).toBe(found)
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
