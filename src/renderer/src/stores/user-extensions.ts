/**
 * Die Nutzer-Erweiterungen im Fenster (erweiterungen/10, Q16, Q17): was der Lader in Nutzerdaten und Ordner fand, mit
 * Zustand, Einstellungen und Beiträgen (Befehle und Seiten in der Suche, Seiten im Hauptbereich). Die Beiträge stehen
 * aus dem Manifest da; das Renderer-Bündel lädt erst beim ersten Befehl oder beim Öffnen einer Seite (`lazyExtension`),
 * mit der API v1 als Kontextobjekt (`createExtensionApi`).
 *
 * Es laufen nur bereite, die nicht abgeschaltet sind und deren `uses` laufen: Als `Plugin` aus dem Manifest
 * (`manifestToPlugin`) stehen sie im Register des Fensters (Store `plugin-register`, erweiterungen/25) neben dem
 * Kern, mit demselben Schalter; Namen `<id>.<name>` bildet nur `nameIn`, zurück führt `ownerOf`. Aus dem Ordner sind nur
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
 *
 * Fähigkeiten (erweiterungen/26): Je bereiter Erweiterung steht ihr Teil im Store `plugin-slots` (`userParts`, Naht
 * `userSlotOf`), mit Stellvertretern für ihre Renderer-Fähigkeiten; das Bündel lädt erst beim ersten Gebrauch.
 * Ebenso ihre Inhaltsarten der Felder (erweiterungen/24): Das Bündel lädt beim ersten Öffnen einer passenden Datei;
 * fehlt ihm die Ansicht einer Art des Manifests, lädt es nicht (`load-failed`), und das Feld zeigt Text.
 *
 * Befehle, Kürzel und Statuswort (erweiterungen/28): Befehle mit `menu` stehen auch in der Suche; die Kürzel der
 * laufenden entscheidet `userKeyParts` (Kern zuerst, dann die frühere), die Liste nennt vergebene. Das Statuswort
 * hält der Store `user-extension-status`, gesetzt vom Bündel (`status.set`) oder vom Haupt-Teil (`listen`).
 *
 * Ribbon-Bereiche und eigener Abschnitt (erweiterungen/29): Je Bereich steht eine Hülle seiner Liste im Teil, die
 * beim ersten Öffnen lädt, dazu sein Zähler, der erst gilt, wenn das Bündel geladen ist (`loaded`); mit
 * `contributes.settingsSection` die Hülle des Abschnitts (`./user-extension-parts.ts`). Was das Manifest nennt, muss
 * das Bündel bringen (`requires`), sonst steht sie als `load-failed`.
 */
import * as pinia from 'pinia'
import { defineStore } from 'pinia'
import * as vue from 'vue'
import { computed, defineAsyncComponent, shallowRef, watch } from 'vue'
import type { Language } from '../../../shared/i18n'
import type { Refused } from '../../../shared/file-problem'
import { acceleratorOf, keyLabel } from '../../../shared/command-keys'
import { nameIn } from '../../../shared/plugins/define'
import type { FailureReason } from '../../../shared/plugins/failure'
import { manifestToPlugin, textIn, type UserPlugin } from '../../../shared/plugins/manifest-to-plugin'
import { switchedOff } from '../../../shared/plugins/order'
import { ownerOf, pagesOf } from '../../../shared/plugins/registry'
import type { SettingValue } from '../../../shared/extension-api/api'
import { createExtensionApi } from '../../../shared/extension-api/client'
import { instanceKeyOf } from '../../../shared/extension-api/discover'
import { extensionUrl, SHARED_KEY, type SharedModule } from '../../../shared/extension-api/hosting'
import { lazyExtension } from '../../../shared/extension-api/lazy'
import { bundledPaneKind, missingPaneKinds } from '../../../shared/extension-api/pane-kinds'
import { corePlugins } from '../../../shared/plugins'
import { api } from '../app/api'
import { ownInterval } from '../composables/use-dom-event'
import { currentLanguage, m } from '../composables/use-i18n'
import { extensionPaneShell } from '../composables/use-pane-kind-view'
import { reportError } from '../errors/report-error'
import { loadBundle } from '../extensions/load-bundle'
import { localized, type ExtensionEntry } from '../extensions/extension-view'
import { statusWords } from '../extensions/status-words'
import { nameOf, readUserExtensions, userEntries, type LoadedExtension } from '../extensions/user-entries'
import type { PaneKindHost } from '../extensions/user-pane-kinds'
import { userKeyParts } from '../extensions/user-keys'
import { readCount } from '../extensions/user-counts'
import { userSlotOf, type StandInReactivity, type UserContainers } from '../extensions/user-slots'
import { useEnvironmentStore } from './environment'
import { useNoticesStore } from './notices'
import { usePluginRegisterStore } from './plugin-register'
import type { PluginPart } from '../frame/plugin-slots'
import { usePluginSlotsStore } from './plugin-slots'
import { useSettingsStore } from './settings'
import { useSidebarStore } from './sidebar'
import { listHull, sectionHull } from './user-extension-parts'
import { useUserExtensionStatusStore } from './user-extension-status'

type Started = ReturnType<typeof lazyExtension>
type RunResult = Awaited<ReturnType<Started['run']>> | Refused<'not-running'>
type PageResult = Awaited<ReturnType<Started['page']>> | Refused<'not-running'>

/** Ein Beitrag für die Suche: ein Befehl oder das Öffnen einer Seite. */
interface ExtensionAction {
  /** `<id>.<befehl>` bzw. `<id>.<seite>`: der Name im Register (`nameIn`). */
  id: string
  title: string
  kind: 'command' | 'page'
  /** Die `id` der Erweiterung. */
  plugin: string
  /** Der Name des Befehls bzw. der Seite in der Erweiterung. */
  own: string
}

/** Eine Nutzer-Erweiterung der Liste mit ihrem Beschreiber aus dem Manifest. */
interface Described {
  readonly one: LoadedExtension
  readonly plugin: UserPlugin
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

/** Die Kern-Erweiterungen, die die Ausnahme von der Vertrauensfrage anbieten (`trust-exemption`, erweiterungen/32). */
const EXEMPTING = corePlugins.flatMap(({ id, capabilities }) =>
  (capabilities as readonly string[] | undefined)?.includes('trust-exemption') ? [id] : []
)

export const useUserExtensionsStore = defineStore('user-extensions', () => {
  const settings = useSettingsStore()
  const environments = useEnvironmentStore()
  const register = usePluginRegisterStore()
  const status = useUserExtensionStatusStore()
  const list = shallowRef<readonly LoadedExtension[]>([])
  const values = shallowRef<Readonly<Record<string, Readonly<Record<string, SettingValue>>>>>({})
  const started = new Map<string, { extension: Started; dispose(): void }>()
  /** Je Erweiterung, wie oft sie neu geladen wurde: Teil der Adresse ihres Bündels. */
  const reloads = new Map<string, number>()
  /** Je Erweiterung ihr Teil mit den Stellvertretern ihrer Fähigkeiten; neu, wenn ihr Bündel endete. */
  const parts = new Map<string, PluginPart>()
  /** Abgesicherter Start (Q23): Von Nutzern läuft nichts. */
  const safeMode = shallowRef(false)
  /** Die Erweiterungen, deren Bündel geladen ist und `activate` lief (erweiterungen/29): Zähler gelten erst dann. */
  const loaded = shallowRef<ReadonlySet<string>>(new Set())
  const unload = (id: string) => (loaded.value = new Set([...loaded.value].filter((one) => one !== id)))
  let latest = 0
  /** Die neueste Lesung von `load`. */
  let newest: Promise<void> = Promise.resolve()

  /** Jede mit gültigem Manifest, als `Plugin`. */
  const described = computed<readonly Described[]>(() =>
    list.value.flatMap((one) => (one.manifest ? [{ one, plugin: manifestToPlugin(one.manifest) }] : []))
  )
  /** Die bereiten: Nur sie stehen im Register; nicht vertraute, im abgesicherten Start und fehlgeschlagene nicht. */
  const ready = computed(() =>
    described.value.filter(({ one }) => one.state.kind === 'ready').map(({ plugin }) => plugin)
  )
  register.connectUsers(() => ready.value)
  /** Die Liste mit dem Grund des Registers für die, die es nicht eintrug (`name-conflict`). */
  const shown = computed<readonly LoadedExtension[]>(() =>
    list.value.map((one) => {
      const reason = one.state.kind === 'ready' ? register.failed.get(one.id) : undefined
      return reason ? { ...one, state: { kind: 'failed', reason } } : one
    })
  )
  /** Die bereiten, die das Register eintrug und die laufen; eine mit der `id` des Kerns läuft nicht mit ihm. */
  const running = computed<ReadonlySet<string>>(
    () =>
      new Set(shown.value.flatMap(({ id, state }) => (state.kind === 'ready' && register.running.has(id) ? [id] : [])))
  )
  /** Die laufenden Kern-Erweiterungen: Sie erfüllen `uses` in der Liste. */
  const switches = () => ({
    disabled: switchedOff(register.plugins, settings.values.pluginSwitches),
    core: [...register.running].filter((id) => corePlugins.some((plugin) => plugin.id === id))
  })
  const environment = () => environments.environment?.path

  const apiOf = ({ id, manifest }: LoadedExtension) =>
    createExtensionApi(
      api,
      {
        id,
        ...(manifest && { settings: manifest.settings, uses: manifest.uses }),
        call: (channel, input) => api.userExtensions.call({ channel, input }),
        runOwn: (command) => run(id, command),
        statusWords: manifest?.contributes.status?.words ?? [],
        setStatus: (word) => status.set(id, word)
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

  /**
   * Liest die Orte neu (Q16). Eine ältere Antwort, die später kommt, gilt nicht mehr; ihr Aufrufer wartet dann auf die
   * neueste Lesung. So liest, wer danach `list` prüft (die Vertrauensfrage beim Öffnen), nie den alten Stand, auch
   * wenn ein anderer Teil des Fensters zugleich neu liest.
   */
  function load(): Promise<void> {
    const ticket = ++latest
    const reading = readOnce(ticket)
    newest = reading
    return reading
  }

  async function readOnce(ticket: number): Promise<void> {
    try {
      const read = readUserExtensions(await api.userExtensions.list())
      const stored = await readValues(read)
      if (ticket !== latest) return await newest
      list.value = read
      values.value = stored
      // Das Wort eines Haupt-Teils, das vor diesem Fenster gesetzt wurde (erweiterungen/28).
      for (const one of read) if (one.status !== undefined) status.set(one.id, one.status)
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
    parts.delete(id)
    unload(id)
    reloads.set(id, (reloads.get(id) ?? 0) + 1)
    return load()
  }

  /**
   * Hört im Katalog (architecture/135), wenn der Kern eine abschaltet (`extension.disabled` mit einem Grund der
   * Aufsicht, erweiterungen/12); nach einem Absturz ein leiser Hinweis, ohne Aktion. Dazu, wenn ein Agent eine
   * Erweiterung neu lud (`extension.reloaded`, erweiterungen/13).
   */
  function listen(): () => void {
    const disabled = api.events.on('extension.disabled', ({ payload }) => {
      const { extension: id, reason } = payload
      // Der Schalter der Liste ist kein Fehlschlag; den liest die Liste selbst.
      if (reason === 'switched-off') return
      // Nur die Instanz dieses Fensters: aus seinem Ordner mit dessen Umgebung, aus den Nutzerdaten ohne.
      const shown = list.value.find((one) => one.id === id)
      if (!shown || (shown.scope ? payload.environment !== environment() : payload.environment !== undefined)) return
      const { manifest } = shown
      markFailed(id, reason)
      const name = manifest ? localized(nameOf(manifest), currentLanguage()).text : id
      if (reason === 'crashed') useNoticesStore().showNotice(m().extensions.crashNotice(name))
    })
    const reloaded = api.events.on('extension.reloaded', ({ payload }) => void reload(payload.extension))
    // Das Statuswort eines Haupt-Teils (erweiterungen/28), nur von der Instanz dieses Fensters.
    const worded = api.userExtensions.onStatus(({ key, word }) => {
      const own = list.value.find((one) => instanceKeyOf(one) === key)
      if (own) status.set(own.id, word)
    })
    return () => (disabled(), reloaded(), worded())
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
    const found = shown.value.find((one) => one.id === id)
    const manifest = found?.manifest
    const renderer = manifest?.renderer
    if (!found || !manifest || !renderer || !running.value.has(id)) return undefined
    let one = started.get(id)
    if (!one) {
      const made = apiOf(found)
      const count = reloads.get(id)
      const url = `${extensionUrl(id, renderer, found.scope)}${count ? `?reload=${count}` : ''}`
      const load = () => (provideSharedModules(), loadBundle(url))
      const contributes = manifest.contributes
      const extension = lazyExtension(load, made.api, {
        requires: {
          sidebarLists: Object.keys(contributes.ribbonAreas ?? {}),
          settingsSection: contributes.settingsSection === true,
          missing: (module) => missingPaneKinds(manifest, module)
        },
        onReady: () => (loaded.value = new Set([...loaded.value, id]))
      })
      one = { extension, dispose: () => (extension.dispose(), made.dispose()) }
      started.set(id, one)
    }
    return one.extension
  }

  const log = { error: (message: string) => reportError('Fähigkeit einer Nutzer-Erweiterung', new Error(message)) }
  const reactivity: StandInReactivity = { cell: () => shallowRef(), lazyComponent: defineAsyncComponent }
  /**
   * Eine angekündigte Fähigkeit, die das Bündel nicht (passend) hat: fehlgeschlagen wie ein Bündel, das nicht lädt;
   * danach gilt der nächste Anbieter.
   */
  const invalid = (id: string, name: string) => {
    reportError('Fähigkeit einer Nutzer-Erweiterung', new Error(`${id}/${name}`))
    markFailed(id)
  }
  const loadCapability = async (id: string, name: string) => {
    const found = await withStarted(id, (extension) => extension.part('capabilities', name))
    if ('reason' in found && found.reason === 'unknown-part') invalid(id, name)
    return 'reason' in found ? undefined : found.impl
  }
  /** Die Ansicht einer Inhaltsart, beim ersten Öffnen einer passenden Datei; lädt das Bündel nicht, keine. */
  const paneKinds: PaneKindHost = {
    async load(id, art) {
      const found = await withStarted(id, (extension) => extension.part('paneKinds', art))
      if ('reason' in found) return undefined
      const view = bundledPaneKind(found.impl)
      return view && { ...view, context: found.context }
    },
    wrap: extensionPaneShell,
    language: currentLanguage
  }
  const slots = usePluginSlotsStore()
  /** Ein Teil des Bündels für eine Hülle (erweiterungen/29); scheitert das Laden, steht sie als fehlgeschlagen. */
  const containerPart = (id: string, kind: 'sidebarLists' | 'settingsSection', name: string) =>
    withStarted(id, (extension) => extension.part(kind, name))
  const containers: UserContainers = {
    list: (id, own) => {
      const area = nameIn({ id, origin: 'user' }, own)
      return listHull(
        () => containerPart(id, 'sidebarLists', own),
        // Erst in der Hülle gefragt: Der Store der Seitenleiste braucht das Fenster.
        () => useSidebarStore().areaOf(environment() ?? '') === area
      )
    },
    section: (id) => sectionHull(() => containerPart(id, 'settingsSection', '')),
    count: (id, own) => {
      const plugin = ready.value.find((one) => one.id === id)
      if (!plugin || !loaded.value.has(id)) return undefined
      return readCount(plugin, started.get(id)?.extension.count(own), currentLanguage())
    }
  }
  const sectionDeclared = (id: string) =>
    list.value.find((one) => one.id === id)?.manifest?.contributes.settingsSection === true
  const partOf = (plugin: UserPlugin) => {
    const part =
      parts.get(plugin.id) ??
      userSlotOf(
        plugin,
        loadCapability,
        { log, reactivity, invalid, containers, paneKinds },
        sectionDeclared(plugin.id)
      )
    parts.set(plugin.id, part)
    return part
  }

  /** Geht eine aus (Schalter, `uses`, Fehlschlag), endet, was sie anmeldete (Q11), auch ihre Stellvertreter. */
  watch(running, (now) => {
    status.retain(now)
    for (const [id, one] of started)
      if (!now.has(id)) {
        one.dispose()
        started.delete(id)
        parts.delete(id)
        unload(id)
      }
    slots.userParts = ready.value.map(partOf)
  })
  watch(ready, (now) => (slots.userParts = now.map(partOf)), { immediate: true })
  // Schaltet die Kern-Erweiterung mit der Ausnahme von der Vertrauensfrage, gilt sie neu (erweiterungen/32): neu lesen.
  watch(
    () => {
      const off = switchedOff(corePlugins, settings.values.pluginSwitches)
      return EXEMPTING.map((id) => off.includes(id)).join()
    },
    () => void load()
  )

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

  /** Wem die Seite `<id>.<seite>` gehört: die Erweiterung und der Name der Seite in ihr. */
  const pageOwner = (name: string) =>
    ownerOf(
      described.value.map(({ plugin }) => plugin),
      'pages',
      name
    )

  /**
   * Die Seite `<id>.<seite>`: ihre Komponente mit Kontextobjekt, beim ersten Öffnen geladen. Eine Seite, die das
   * Manifest nicht nennt, fragt wie bisher das Bündel (`unknown-page`); den Namensraum liefert `nameIn`.
   */
  function page(name: string): Promise<PageResult> {
    const owner = ready.value.find((plugin) => name.startsWith(nameIn(plugin, '')))
    if (!owner) return Promise.resolve({ reason: 'not-running' })
    const own = name.slice(nameIn(owner, '').length)
    return withStarted(owner.id, (extension) => extension.page(own))
  }

  /** Der Titel einer Seite: Schlüssel aus dem Manifest, Text mit seiner Sprache aus dem eigenen Katalog. */
  function titleOf(plugin: UserPlugin, own: string, language: Language) {
    const manifest = described.value.find((one) => one.plugin === plugin)?.one.manifest
    const key = manifest?.contributes.pages[own]?.title
    return key === undefined ? undefined : textIn(plugin.messages[language], key)
  }

  /** Der Titel einer Seite `<id>.<seite>` in der Sprache des Fensters, mit der Sprache, in der er steht. */
  function pageTitle(name: string, language: Language = 'de') {
    const owner = pageOwner(name)
    const found = owner && titleOf(owner.plugin, owner.own, language)
    return found ? { text: found.text, lang: found.lang } : { text: name, lang: 'en' as const }
  }

  /** Die laufenden mit ihrem Manifest, in der Folge der Liste. */
  const runningUsers = computed(() =>
    described.value.flatMap(({ one, plugin }) =>
      running.value.has(plugin.id) && one.manifest ? [{ plugin, manifest: one.manifest }] : []
    )
  )

  /** Befehle (auch die des Menüs, erweiterungen/28) und Seiten der laufenden, für die Suche; Titel aus ihrem Katalog (Q19). */
  function actions(language: Language): ExtensionAction[] {
    return runningUsers.value.flatMap(({ plugin, manifest }) => {
      const commands = Object.entries(manifest.contributes.commands).map(([own, spec]) => ({
        id: nameIn(plugin, own),
        own,
        plugin: plugin.id,
        kind: 'command' as const,
        title: textIn(plugin.messages[language], spec.title)?.text ?? own
      }))
      const pages = pagesOf([plugin]).flatMap((id) => {
        const own = ownerOf([plugin], 'pages', id)?.own
        if (own === undefined) return []
        const title = titleOf(plugin, own, language)?.text ?? own
        return [{ id, own, plugin: plugin.id, kind: 'page' as const, title }]
      })
      return [...commands, ...pages]
    })
  }

  /** Warum eine nicht läuft, wenn sie fehlschlug (auch `name-conflict` aus dem Register); sonst `undefined`. */
  function failureOf(id: string): FailureReason | undefined {
    const state = shown.value.find((one) => one.id === id)?.state
    return state?.kind === 'failed' ? state.reason : undefined
  }

  /** Warum die Erweiterung der Seite `<id>.<seite>` nicht läuft, wenn sie fehlschlug. */
  function pageFailure(name: string): FailureReason | undefined {
    const owner = pageOwner(name)
    return owner ? failureOf(owner.plugin.id) : undefined
  }

  /** Kürzel der laufenden (erweiterungen/28): was das Fenster abfängt, was die Übersicht zeigt, was vergeben ist. */
  const keyParts = (language: Language) => userKeyParts(runningUsers.value, api.host.id, language)

  /** Die Statuswörter der laufenden in der Sprache des Fensters (erweiterungen/28). */
  const shownWords = (language: Language) =>
    statusWords(
      runningUsers.value.map(({ plugin }) => plugin),
      status.words,
      language
    )

  /** Die Einträge für die Liste der Erweiterungen, mit vergebenen Kürzeln. */
  function entries(language: Language): ExtensionEntry[] {
    const host = api.host.id
    const taken = new Map(
      [...keyParts(language).taken].map(([id, keys]) => [
        id,
        keys.map((one) => keyLabel(acceleratorOf(one.keys, host)))
      ])
    )
    return userEntries(shown.value, { ...switches(), values: values.value, language, taken })
  }

  /** Speichert eine Einstellung nach dem Schema des Manifests; danach zeigt die Liste, was gilt. */
  async function setSetting(id: string, key: string, value: SettingValue): Promise<void> {
    const found = list.value.find((one) => one.id === id)
    if (!found) return
    const saved = await apiOf(found).api.settings.set(key, value, environment())
    if ('saved' in saved) values.value = { ...values.value, [id]: { ...values.value[id], [key]: value } }
  }

  return {
    ...{ list, running, safeMode, load, reload, loadMode, listen, restart },
    ...{ run, page, pageTitle, failureOf, pageFailure, actions, entries, setSetting, keyParts, statusWords: shownWords }
  }
})
