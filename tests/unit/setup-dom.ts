/**
 * Vor jedem Test im Projekt `dom`: frische Fake-API, Sprache Deutsch; danach keine Importe mehr, die noch laufen.
 * Das Projekt läuft ohne Isolation (infrastructure/27): Die Dateien eines Workers teilen sich happy-dom und die geladenen
 * Module. Diese Datei lädt Vitest vor jeder Testdatei neu; sie gibt der Datei das Dokument und die Module, die sie mit
 * eigenem Worker hätte, und räumt nach ihr auf.
 */
import { afterAll, afterEach, beforeEach, vi } from 'vitest'
import { snapshotDom } from './dom-reset'
import { garbageCollector } from './garbage-collector'
import { mocksModules } from './mocks-modules'

// Eine Datei mit `vi.mock` bekommt frische Module (siehe `mocks-modules.ts`); darum lädt diese Datei ihre Hilfen erst
// danach.
const fresh = mocksModules()
if (fresh) vi.resetModules()

const [{ FakeSearchWorker }, { setLanguage }, { useFakeApi }, { createFakeApi }, { forgetApp }, testUtils] =
  await Promise.all([
    import('./fake-search-worker'),
    import('../../src/renderer/src/composables/use-i18n'),
    import('./api-module'),
    import('./fake-api'),
    import('./mounted'),
    import('@vue/test-utils')
  ])

// happy-dom kennt `autofocus` nur als Attribut. Ohne die Eigenschaft setzt Vue
// `:autofocus="false"` als leeres Attribut, und jeder Knopf wäre vorgewählt.
if (!('autofocus' in HTMLElement.prototype)) {
  Object.defineProperty(HTMLElement.prototype, 'autofocus', {
    configurable: true,
    get(this: HTMLElement) {
      return this.hasAttribute('autofocus')
    },
    set(this: HTMLElement, value: boolean) {
      this.toggleAttribute('autofocus', value)
    }
  })
}

// Was eine frühere Datei nach ihrem Aufräumen noch eingehängt, gesetzt oder umgestellt hat (ein Fall nach Ablauf seiner
// Frist läuft weiter, infrastructure/27), erbt diese Datei nicht.
forgetApp()
vi.useRealTimers()

const restoreDom = snapshotDom()

const collectGarbage = garbageCollector()

beforeEach(() => {
  // Die Suche in einer Umgebung startet den Arbeits-Thread der Dateisuche (suche/04).
  FakeSearchWorker.all = []
  vi.stubGlobal('Worker', FakeSearchWorker)
  useFakeApi(createFakeApi())
  setLanguage('de')
})

// Verzögert geladene Komponenten (`defineAsyncComponent`) starten ihren Import beim Einhängen. Endete er erst nach dem
// Abbau der Umgebung, brach Vitest den Lauf ab: „Cannot load … after the environment was torn down“ (infrastructure/24, infrastructure/27).
// Darum wartet jeder Test auf alle Importe, die er gestartet hat, samt deren Importen. Als letzter `afterEach` läuft
// dieser nach denen der Testdatei, also auch nach dem Aushängen.
afterEach(() => vi.dynamicImportSettled())

// Nach der Datei: eingehängt Gebliebenes aushängen (es hinge sonst mit seinen Listenern am geteilten Fenster) und die
// aktive Pinia vergessen, echte Uhr, Globals und Umgebungsvariablen zurück, das Dokument wie vorher, dann den Speicher
// aufräumen (siehe `garbage-collector.ts`).
afterAll(async () => {
  forgetApp()
  // `enableAutoUnmount` darf je Modul nur einmal laufen; die nächste Datei ruft es vielleicht wieder.
  testUtils.disableAutoUnmount()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  await restoreDom()
  if (fresh) vi.resetModules()
  collectGarbage()
})
