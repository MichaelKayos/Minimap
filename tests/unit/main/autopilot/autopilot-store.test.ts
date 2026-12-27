/**
 * Das gespeicherte Profil des Autopiloten (cli-aufrufe Q45): Das alte Wort `permissionMode` liest sich als Profil;
 * gespeichert wird die ganze Konfiguration neu, das alte Wort fällt dabei weg, auch wenn die Vorgabe ohne Eintrag steht.
 */
import { expect, it, vi } from 'vitest'
import { createAutopilotStore } from '@src/main/adapters/app-data/autopilot-store'
import { DEFAULT_AUTOPILOT } from '@src/shared/autopilot/config'
import { memoryAppData } from '@tests/fakes/app-data'

it('ein altes Wort weicht beim Speichern der Vorgabe ohne Eintrag', () => {
  const { appData } = memoryAppData()
  const store = createAutopilotStore(appData, { error: vi.fn() }, 'posix')
  const folder = '/projekte/nordlicht'
  store.saveConfig(folder, { ...DEFAULT_AUTOPILOT, permissionMode: 'plan' } as never)
  expect(store.config(folder).profile).toBe('read-only')
  store.saveConfig(folder, DEFAULT_AUTOPILOT)
  expect(store.config(folder)).toEqual(DEFAULT_AUTOPILOT)
  expect(store.config(folder).profile).toBeUndefined()
})
