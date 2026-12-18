/**
 * Vor jeder Testdatei im Projekt `renderer-node`, das ohne Isolation läuft (infrastructure/27): Die Dateien eines Workers
 * teilen sich die geladenen Module. Damit eine Datei sieht, was sie mit eigenem Worker sähe, setzt diese Datei den
 * Zustand auf Modulebene zurück, den die Tests sonst erben würden: eine frische Fake-API (wie früher je Datei), Deutsch,
 * keine aktive Pinia; nach der Datei echte Uhr, Globals und Umgebungsvariablen. Vitest lädt sie vor jeder Testdatei
 * neu und stellt Spione danach selbst zurück.
 */
import { afterAll, vi } from 'vitest'
import { mocksModules } from './mocks-modules'

// Eine Datei mit `vi.mock` bekommt frische Module, die übrigen teilen sich ihre (siehe `mocks-modules.ts`).
const fresh = mocksModules()
if (fresh) vi.resetModules()

const [{ useFakeApi }, { createFakeApi }, { setLanguage }, { setActivePinia }] = await Promise.all([
  import('./api-module'),
  import('./fake-api'),
  import('../../src/renderer/src/composables/use-i18n'),
  import('pinia')
])
useFakeApi(createFakeApi())
setLanguage('de')
setActivePinia(undefined)

afterAll(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  if (fresh) vi.resetModules()
})
