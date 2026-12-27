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

const { setActivePinia } = await import('pinia')
setActivePinia(undefined)
// Frische Module bringen ihre Vorgaben schon mit (eigene Fake-API, Deutsch). Lüde diese Datei sie hier, hingen Vertrag
// und Katalog an der echten Liste der Erweiterungen, bevor die Testdatei sie mit `vi.mock` ersetzt.
if (!fresh) {
  const [{ useFakeApi }, { createFakeApi }, { setLanguage }] = await Promise.all([
    import('./api-module'),
    import('./fake-api'),
    import('../../src/renderer/src/composables/use-i18n')
  ])
  useFakeApi(createFakeApi())
  setLanguage('de')
}

afterAll(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  if (fresh) vi.resetModules()
})
