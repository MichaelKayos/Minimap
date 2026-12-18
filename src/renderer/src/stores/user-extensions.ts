/**
 * Die Nutzer-Erweiterungen im Fenster (erweiterungen/10, Q16, Q17): was der Lader in Nutzerdaten und Ordner fand, mit
 * Zustand, Einstellungen und Beiträgen (Befehle und Seiten in der Suche, Seiten im Hauptbereich). Die Beiträge stehen
 * aus dem Manifest da; das Renderer-Bündel lädt erst beim ersten Befehl oder beim Öffnen einer Seite (`lazyExtension`),
 * mit der API v1 als Kontextobjekt (`createExtensionApi`).
 *
 * Es laufen nur bereite, die nicht abgeschaltet sind und deren `uses` laufen (`userRunning`). Aus dem Ordner sind nur
 * die bereit, denen vertraut wird (erweiterungen/11, Store `extension-trust`); ihr Bündel lädt mit der Umgebung in der
 * Adresse (`scope`). Ein Bündel, das nicht lädt, steht danach als
 * fehlgeschlagen mit Grund `load-failed`; der Rest der App läuft weiter. Geht eine aus, endet, was sie anmeldete.
 *
 * Mit dem Erweiterungs-Host-Prozess (erweiterungen/12): Der Renderer-Teil ruft seinen Haupt-Teil über `ext.<id>.*`
 * (`user-extensions.call`). Schaltet der Kern eine ab (Absturz, lädt nicht), steht sie mit Grund da, nach einem
 * Absturz mit leisem Hinweis ohne Aktion (`listen`). Im abgesicherten Start (`safeMode`, Q23) läuft keine; der
 * Hinweis darauf kommt einmal je Lauf (`loadMode`).
 *
 * Neuladen im Entwicklermodus (erweiterungen/13): „Neu laden“ und `reload_extension` eines Agenten (`listen`) lesen
 * die Liste neu; das Bündel der Erweiterung endet und lädt beim nächsten Gebrauch unter neuer Adresse (`?reload=<n>`),
 * sonst gäbe das Fenster das alte Modul zurück.
 */
import * as pinia from 'pinia'
import { defineStore } from 'pinia'
import * as vue from 'vue'
import { computed, shallowRef, watch } from 'vue'
import type { Language } from '../../../shared/i18n'
import type { Refused } from '../../../shared/file-problem'
import type { FailureReason } from '../../../shared/plugins/failure'
import type { SettingValue } from '../../../shared/extension-api/api'
import { instanceKeyOf } from '../../../shared/extension-api/discover'
import { createExtensionApi } from '../../../shared/extension-api/client'
import { extensionUrl, SHARED_KEY, type SharedModule } from '../../../shared/extension-api/hosting'
import { lazyExtension } from '../../../shared/extension-api/lazy'
import { api } from '../app/api'
import { ownInterval } from '../composables/use-dom-event'
import { currentLanguage, m } from '../composables/use-i18n'
import { usePluginStates } from '../composables/use-plugin-states'
import { reportError } from '../errors/report-error'
import { loadBundle } from '../extensions/load-bundle'
import { localized, type ExtensionEntry } from '../extensions/extension-view'
import {
  nameOf,
  readUserExtensions,
  textOf,
  userEntries,
  userRunning,
  type LoadedExtension
} from '../extensions/user-entries'
import { useEnvironmentStore } from './environment'
import { useNoticesStore } from './notices'
import { useSettingsStore } from './settings'

type Started = ReturnType<typeof lazyExtension>
type RunResult = Awaited<ReturnType<Started['run']>> | Refused<'not-running'>
type PageResult = Awaited<ReturnType<Started['page']>> | Refused<'not-running'>

/** Ein Beitrag für die Suche: ein Befehl oder das Öffnen einer Seite. */
interface ExtensionAction {
  /** `<id>.<befehl>` bzw. `<id>.<seite>`, wie Nutzer-Erweiterungen Namen bekommen. */
  id: string
  title: string
  kind: 'command' | 'page'
}

/**
 * Die gemeinsamen Bibliotheken für die Bündel (Q14): dieselbe Instanz von `vue` und `pinia` wie die App und die
 * Laufzeit von `@minimap/extension-api` (nur `defineExtension`), unter `Symbol.for('minimap.shared')`. Die Module
 * unter `minimap-extension://host/` lesen sie dort (`sharedModuleSource`). Einmal, vor dem ersten Bündel.
 */
function provideSharedModules(): void {
  const global = globalThis as unknown as Record<symbol, Readonly<Record<SharedModule, object>> | undefined>
  global[Symbol.for(SHARED_KEY)] ??= {
    vue,
    pinia,
    '@minimap/extension-api': { defineExtension: <T>(extension: T): T => extension }
  }
}

export const useUserExtensionsStore = defineStore('user-extensions', () => {
  const settings = useSettingsStore()
  const environments = useEnvironmentStore()
  const core = usePluginStates()
  const list = shallowRef<readonly LoadedExtension[]>([])
  const values = shallowRef<Readonly<Record<string, Readonly<Record<string, SettingValue>>>>>({})
  const started = new Map<string, { extension: Started; dispose(): void }>()
  /** Je Erweiterung, wie oft sie neu geladen wurde: Teil der Adresse ihres Bündels. */
  const reloads = new Map<string, number>()
  /** Abgesicherter Start (Q23): Von Nutzern läuft nichts. */
  const safeMode = shallowRef(false)
  let latest = 0

  const switches = () => ({ disabled: settings.values.disabledPlugins, core: [...core.running.value] })
  const running = computed(() => userRunning(list.value, switches()))
  const environment = () => environments.environment?.path

  const apiOf = ({ id, manifest }: LoadedExtension) =>
    createExtensionApi(
      api,
      {
        id,
        ...(manifest && { settings: manifest.settings, uses: manifest.uses }),
        call: (channel, input) => api.userExtensions.call({ channel, input }),
        runOwn: (command) => run(id, command)
      },
      ownInterval
    )

  /** Die gespeicherten Einstellungen der bereiten; eine, die nicht lesbar ist, zeigt ihre Vorgaben. */
  async function readValues(read: readonly LoadedExtension[]) {
    const withSettings = read.filter(({ state, manifest }) => state.kind === 'ready' && manifest?.settings)
    const pairs = await Promise.all(
      withSettings.map(async (one) => [one.id, await apiOf(one).api.settings.get(environment())] as const)
    )
    return Object.fromEntries(pairs)
  }

  /** Liest die Orte neu (Q16). Eine ältere Antwort, die später kommt, gilt nicht mehr. */
  async function load(): Promise<void> {
    const ticket = ++latest
    try {
      const read = readUserExtensions(await api.userExtensions.list())
      const stored = await readValues(read)
      if (ticket !== latest) return
      list.value = read
      values.value = stored
    } catch (error) {
      reportError('Nutzer-Erweiterungen laden', error)
    }
  }

  /** Nach einem Bündel, das nicht lädt, oder vom Kern abgeschaltet: fehlgeschlagen mit Grund; Beiträge und Code gehen. */
  function markFailed(id: string, reason: FailureReason = 'load-failed'): void {
    list.value = list.value.map((one) => (one.id === id ? { ...one, state: { kind: 'failed', reason } } : one))
  }

  /** Liest die Liste neu; das Bündel von `id` endet und lädt beim nächsten Gebrauch frisch. */
  function reload(id: string): Promise<void> {
    started.get(id)?.dispose()
    started.delete(id)
    reloads.set(id, (reloads.get(id) ?? 0) + 1)
    return load()
  }

  /**
   * Hört, wenn der Kern eine abschaltet (erweiterungen/12); nach einem Absturz ein leiser Hinweis, ohne Aktion. Dazu,
   * wenn ein Agent eine Erweiterung neu lud (erweiterungen/13).
   */
  function listen(): () => void {
    const disabled = api.userExtensions.onDisabled(({ id, key, reason }) => {
      // Nur die Instanz dieses Fensters: Aus einem anderen Ordner betrifft sie es nicht.
      const shown = list.value.find((one) => one.id === id)
      if (!shown || instanceKeyOf(shown) !== key) return
      const { manifest } = shown
      markFailed(id, reason)
      const name = manifest ? localized(nameOf(manifest), currentLanguage()).text : id
      if (reason === 'crashed') useNoticesStore().showNotice(m().extensions.crashNotice(name))
    })
    const reloaded = api.userExtensions.onReloaded(({ id }) => void reload(id))
    return () => (disabled(), reloaded())
  }

  /** Fragt den abgesicherten Start ab; das erste Fenster des Laufs sagt ihn einmal an. */
  async function loadMode(): Promise<void> {
    try {
      const mode = await api.userExtensions.mode()
      safeMode.value = mode.safeMode
      if (mode.announce) useNoticesStore().showNotice(m().extensions.safeMode.notice)
    } catch (error) {
      reportError('Abgesicherten Start abfragen', error)
    }
  }

  /** Startet die App neu, mit oder ohne Erweiterungen von Nutzern (über die Rückfrage zum Beenden). */
  const restart = (withoutExtensions: boolean): Promise<void> =>
    api.userExtensions.restart({ safeMode: withoutExtensions })

  /** Die Erweiterung mit ihrem Bündel, beim ersten Gebrauch angelegt; ohne Renderer-Teil oder nicht laufend keine. */
  function startedOf(id: string): Started | undefined {
    const found = list.value.find((one) => one.id === id)
    const renderer = found?.manifest?.renderer
    if (!found || !renderer || !running.value.has(id)) return undefined
    let one = started.get(id)
    if (!one) {
      const made = apiOf(found)
      const count = reloads.get(id)
      const url = `${extensionUrl(id, renderer, found.scope)}${count ? `?reload=${count}` : ''}`
      const load = () => (provideSharedModules(), loadBundle(url))
      const extension = lazyExtension(load, made.api)
      one = { extension, dispose: () => (extension.dispose(), made.dispose()) }
      started.set(id, one)
    }
    return one.extension
  }

  /** Geht eine aus (Schalter, `uses`, Fehlschlag), endet, was sie anmeldete (Q11). */
  watch(running, (now) => {
    for (const [id, one] of started)
      if (!now.has(id)) {
        one.dispose()
        started.delete(id)
      }
  })

  /** Ruft die laufende Erweiterung `id`; scheitert ihr Laden, steht sie danach als fehlgeschlagen. */
  async function withStarted<R extends object>(
    id: string,
    call: (extension: Started) => Promise<R>
  ): Promise<R | Refused<'not-running'>> {
    const extension = startedOf(id)
    if (!extension) return { reason: 'not-running' }
    const result = await call(extension)
    if ('reason' in result && result.reason === 'load-failed') markFailed(id)
    return result
  }

  const run = (id: string, command: string): Promise<RunResult> =>
    withStarted(id, (extension) => extension.run(command))

  /** Die Seite `<id>.<seite>`: ihre Komponente mit Kontextobjekt, beim ersten Öffnen geladen. */
  function page(name: string): Promise<PageResult> {
    const [id = '', own = ''] = name.split('.')
    return withStarted(id, (extension) => extension.page(own))
  }

  /** Der Titel einer Seite `<id>.<seite>` in der Sprache des Fensters, mit der Sprache, in der er steht. */
  function pageTitle(name: string, language: Language = 'de') {
    const [id = '', own = ''] = name.split('.')
    const manifest = list.value.find((one) => one.id === id)?.manifest
    const key = manifest?.contributes.pages[own]?.title
    const text = manifest && key !== undefined ? textOf(manifest, key) : undefined
    return localized(text ?? { en: name }, language)
  }

  /** Befehle und Seiten der laufenden, für die Suche; Titel aus ihrem Katalog (Q19). */
  function actions(language: Language): ExtensionAction[] {
    return list.value.flatMap(({ id, manifest }) => {
      if (!manifest || !running.value.has(id)) return []
      const title = (key: string, fallback: string) =>
        localized(textOf(manifest, key) ?? { en: fallback }, language).text
      return [
        ...Object.entries(manifest.contributes.commands).map(([name, { title: key }]) => ({
          id: `${id}.${name}`,
          title: title(key, name),
          kind: 'command' as const
        })),
        ...Object.entries(manifest.contributes.pages).map(([name, { title: key }]) => ({
          id: `${id}.${name}`,
          title: title(key, name),
          kind: 'page' as const
        }))
      ]
    })
  }

  /** Warum eine nicht läuft, wenn sie fehlschlug; sonst `undefined`. */
  function failureOf(id: string): FailureReason | undefined {
    const state = list.value.find((one) => one.id === id)?.state
    return state?.kind === 'failed' ? state.reason : undefined
  }

  /** Die Einträge für die Liste der Erweiterungen. */
  const entries = (language: Language): ExtensionEntry[] =>
    userEntries(list.value, { ...switches(), values: values.value, language })

  /** Speichert eine Einstellung nach dem Schema des Manifests; danach zeigt die Liste, was gilt. */
  async function setSetting(id: string, key: string, value: SettingValue): Promise<void> {
    const found = list.value.find((one) => one.id === id)
    if (!found) return
    const saved = await apiOf(found).api.settings.set(key, value, environment())
    if ('saved' in saved) values.value = { ...values.value, [id]: { ...values.value[id], [key]: value } }
  }

  return {
    ...{ list, running, safeMode, load, reload, loadMode, listen, restart },
    ...{ run, page, pageTitle, failureOf, actions, entries, setSetting }
  }
})
