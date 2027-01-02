/**
 * Ersatz für `src/renderer/src/app/api.ts` im Projekt `dom` (Alias in
 * `vitest.config.ts`). `api` reicht jeden Zugriff an die Fake-API des laufenden
 * Tests weiter; so sehen auch Stores, die `api` beim Import festhalten, die
 * frische Fake-API jedes Tests.
 */
import { useSettingsStore } from '../../src/renderer/src/stores/settings'
import type { MinimapApi } from '../../src/shared/contract'
import { createFakeApi, type FakeApi } from './fake-api'

export type { FakeApi }

let current: FakeApi
useFakeApi(createFakeApi())

/** Die Fake-API des laufenden Tests. */
export function fakeApi(): FakeApi {
  return current
}

/** Setzt eine neue Fake-API; `setup-dom.ts` ruft das vor jedem Test. */
export function useFakeApi(next: FakeApi): FakeApi {
  // Ohne App.vue folgt der isolierte Store erst beim ersten Schaltauftrag den echten Ereignissen der Fake-API.
  next.pluginSwitches = () => {
    const settings = useSettingsStore()
    settings.follow()
    return settings.values.pluginSwitches
  }
  current = next
  return next
}

export const api: MinimapApi = new Proxy({} as MinimapApi, {
  get: (_target, key) => Reflect.get(current, key),
  has: (_target, key) => Reflect.has(current, key)
})
