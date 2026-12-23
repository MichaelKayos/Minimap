import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import {
  DEFAULT_VIEWPORT,
  MAX_BROWSER_TABS,
  sourceFromAddress,
  type BrowserReason,
  type CommentDraft,
  type GuestState,
  type StoredTab,
  type TabSource,
  type Viewport
} from '../../../shared/browser'
import type { NoteDraftFields } from '../../../shared/studio/note-schema'
import { api } from '../app/api'
import {
  followedSource,
  neighbourAfterClose,
  sameSource,
  showsOrigin,
  storedTab,
  storedTabsOf,
  type BrowserTab
} from '../browser/tabs'
import { sameViewport, type GuestFrame } from '../browser/viewport'
import { createDevHolds } from '../browser/dev-holds'
import { pluginPageRuns } from '../frame/pages'
import { STUDIO_PAGE } from '../frame/studio-layout'
import { usePluginRegisterStore } from './plugin-register'
import { createDraftPersistence } from '../composables/use-studio-draft'
import { useViewStore } from './view'
import { followOnce } from '../composables/use-followers'

/** Was ein Tab außer seiner Quelle mitbringt; Ticket 16 öffnet Prototypen aus der Seitenleiste. */
interface OpenOptions {
  prototypeId?: string
  resume?: StoredTab
}

export type BrowserMode = 'browse' | 'elements' | 'area'

type Opened = { documentEpoch: number } | { reason: BrowserReason }

/**
 * Die Browser-Tabs des Studios in diesem Fenster (design-studio/09): Tableiste,
 * Navigation, Modus und was nach einem Neustart zurückkommt (Q18). Die Gäste
 * selbst hält der Hauptprozess; hier steht, was die Oberfläche zeigt.
 */
export const useBrowserTabsStore = defineStore('browser-tabs', () => {
  const tabs = shallowRef<readonly BrowserTab[]>([])
  const activeId = ref<string>()
  /** Ein neunter Tab wurde abgewiesen (S14); steht als Wort in der Tableiste bis zum nächsten Schließen. */
  const limited = ref(false)
  const mode = ref<BrowserMode>('browse')
  const draft = shallowRef<CommentDraft | null>(null)
  const { unsaved, persist, protectDraft, discardDraft, resetPersistence, followDraft } = createDraftPersistence(
    draft,
    (value) => api.browser.save(storedTabsOf(tabs.value, activeId.value, value))
  )
  /**
   * Der Rahmen der Seite je Tab, wie die Gastfläche ihn zuletzt gerechnet hat
   * (design-studio/12): Layoutgröße und Maßstab für die Markierungen (13, 14).
   */
  const frames = shallowRef<ReadonlyMap<string, GuestFrame>>(new Map())
  /** Die letzte Sequenznummer vom Hauptprozess; ältere Stände gelten nicht. */
  let seq = 0
  let count = 0
  /** Die Generation der Geometrie: steigt mit jeder Meldung der Gastfläche, über alle Tabs. */
  let generation = 0
  let returnTo: string | undefined
  let restoring: Promise<void> | undefined

  const active = computed(() => tabs.value.find((tab) => tab.id === activeId.value))
  const atDraft = computed(
    () =>
      !!draft.value &&
      !!active.value &&
      showsOrigin(active.value, draft.value.tab) &&
      sameViewport(active.value.viewport, draft.value.tab.viewport)
  )
  /** Der Rahmen des aktiven Tabs; `scale` rechnet zwischen Rahmen (CSS-Pixel der App) und Seite um. */
  const activeFrame = computed(() => (activeId.value ? frames.value.get(activeId.value) : undefined))

  const newId = (): string => `bt-${Date.now().toString(36)}-${(++count).toString(36)}`

  function patch(id: string, change: (tab: BrowserTab) => BrowserTab): void {
    tabs.value = tabs.value.map((tab) => (tab.id === id ? change(tab) : tab))
  }

  /** Das Ergebnis eines Ladens: ein Grund bleibt am Tab, bis ein neues Dokument kommt. */
  function settle(id: string, result: Opened, rejected?: string): Opened {
    patch(id, (tab) => {
      const { problem: _problem, rejected: _rejected, ...rest } = tab
      if (!('reason' in result)) return rest
      return { ...rest, problem: result.reason, ...(rejected !== undefined && { rejected }) }
    })
    return result
  }

  async function openGuest(id: string): Promise<Opened | undefined> {
    const tab = tabs.value.find((item) => item.id === id)
    if (!tab?.source || tab.opened) return undefined
    patch(id, (item) => ({ ...item, opened: true }))
    const result = await api.browser.openTab({
      tabId: id,
      source: tab.source,
      ...(tab.prototypeId !== undefined && { prototypeId: tab.prototypeId }),
      ...(tab.check && { check: true as const }),
      ...(tab.chat && { chat: true as const })
    })
    // Ohne Gast (abgewiesen, nicht erreichbar) öffnet „Erneut versuchen“ ihn neu.
    if ('reason' in result) patch(id, (item) => ({ ...item, opened: false }))
    return settle(id, result)
  }

  /**
   * Die Tabs der Umgebung aus den App-Daten, einmal je Fenster (und wieder, nachdem das Studio aus war); erst der
   * sichtbare Tab lädt. Chat-Tabs der Vorschau bleiben davor stehen.
   */
  function restore(): Promise<void> {
    restoring ??= (async () => {
      const saved = await api.browser.restore()
      if (tabs.value.some((tab) => !tab.chat)) return
      const restored = saved.tabs.map((tab) => ({ ...tab, id: newId(), opened: false }))
      tabs.value = [...tabs.value, ...restored]
      activeId.value = activeId.value ?? restored[saved.active]?.id ?? restored[0]?.id
      draft.value = saved.draft
    })()
    return restoring
  }

  async function activate(id: string): Promise<void> {
    if (activeId.value !== id && draft.value && !(await protectDraft())) return
    await selectTab(id)
  }

  async function selectTab(id: string): Promise<void> {
    if (!tabs.value.some((tab) => tab.id === id)) return
    if (activeId.value !== id) {
      activeId.value = id
      mode.value = 'browse'
      if (!active.value?.check) void persist()
    }
    await openGuest(id)
  }

  /**
   * Was beim Öffnen eines Tabs das Studio zeigt (erweiterungen/30): Das Studio meldet sich an, die Gäste kennen es
   * nicht. Ohne Anmeldung öffnet der Tab ohne Sprung.
   */
  const noStudio = async (): Promise<unknown> => undefined
  let studioTab = noStudio
  function onStudioTab(show: () => Promise<unknown>): () => void {
    studioTab = show
    return () => {
      if (studioTab === show) studioTab = noStudio
    }
  }

  /**
   * Öffnet eine Quelle im Studio: Zeigt ein Tab schon denselben Prototyp oder dieselbe
   * Quelle, wird er aktiv; sonst ein neuer Tab, höchstens `MAX_BROWSER_TABS`.
   */
  async function openTab(source: TabSource, options: OpenOptions = {}): Promise<Opened | undefined> {
    await restore()
    await studioTab()
    const existing = tabs.value.find((tab) => {
      if (options.resume) return showsOrigin(tab, options.resume)
      return (
        !tab.check &&
        (options.prototypeId === undefined ? sameSource(tab.source, source) : tab.prototypeId === options.prototypeId)
      )
    })
    if (existing) {
      await activate(existing.id)
      if (options.resume && activeId.value === existing.id) setViewport(options.resume.viewport)
      return undefined
    }
    if (tabs.value.length >= MAX_BROWSER_TABS) {
      limited.value = true
      return { reason: 'limit' }
    }
    if (draft.value && !(await protectDraft())) return { reason: 'busy' }
    const tab: BrowserTab = {
      id: newId(),
      source,
      viewport: options.resume?.viewport ?? DEFAULT_VIEWPORT,
      opened: false,
      ...(options.prototypeId !== undefined && { prototypeId: options.prototypeId })
    }
    tabs.value = [...tabs.value, tab]
    activeId.value = tab.id
    mode.value = 'browse'
    void persist()
    const result = await openGuest(tab.id)
    if (result && 'reason' in result && result.reason === 'limit') limited.value = true
    return result
  }

  /**
   * Der Prüftab (design-studio/20): ein eigener Tab neben denen des Nutzers, höchstens
   * einer je Fenster, mit derselben Grenze von `MAX_BROWSER_TABS`. Seine Kennung oder ein Grund.
   */
  async function openCheckTab(
    source: TabSource,
    prototypeId: string,
    transient = false,
    canOpen: () => boolean = () => true
  ): Promise<string | { reason: BrowserReason }> {
    await restore()
    if (draft.value && !(await protectDraft())) return { reason: 'busy' }
    if (!canOpen()) return { reason: 'gone' }
    const existing = tabs.value.find((tab) => tab.check)
    if (transient && (existing || mode.value !== 'browse')) return { reason: 'busy' }
    if (existing && existing.prototypeId === prototypeId && sameSource(existing.source, source)) {
      await selectTab(existing.id)
      return existing.id
    }
    // Ein Prüftab mit anderer Quelle wird nicht still umgewidmet: Der Dialog nennt die neue.
    if (existing) await closeTab(existing.id)
    if (tabs.value.length >= MAX_BROWSER_TABS) {
      limited.value = true
      return { reason: 'limit' }
    }
    returnTo = transient ? activeId.value : undefined
    const tab: BrowserTab = {
      id: newId(),
      source,
      viewport: DEFAULT_VIEWPORT,
      opened: false,
      prototypeId,
      check: true,
      ...(transient && { chat: true as const })
    }
    tabs.value = [...tabs.value, tab]
    activeId.value = tab.id
    mode.value = 'browse'
    const result = await openGuest(tab.id)
    return result && 'reason' in result ? result : tab.id
  }

  /** „Neuer Tab“: ein leerer Tab, dessen Adressfeld den Fokus bekommt (Konzept §4). */
  async function newTab(): Promise<BrowserTab | undefined> {
    if (draft.value && !(await protectDraft())) return undefined
    if (tabs.value.length >= MAX_BROWSER_TABS) {
      limited.value = true
      return undefined
    }
    const tab: BrowserTab = { id: newId(), viewport: DEFAULT_VIEWPORT, opened: false }
    tabs.value = [...tabs.value, tab]
    activeId.value = tab.id
    mode.value = 'browse'
    return tab
  }

  function focusAfterClose(closing: BrowserTab): string {
    if (closing.check && closing.id === activeId.value && returnTo && tabs.value.some((tab) => tab.id === returnTo))
      return returnTo
    return neighbourAfterClose(
      tabs.value.map((tab) => tab.id),
      closing.id
    )
  }

  /** Schließt einen Tab; zurück kommt, wohin der Fokus geht (Nachbar oder „Neuer Tab“). */
  async function closeTab(id: string): Promise<string | 'new-tab'> {
    const closing = tabs.value.find((tab) => tab.id === id)
    if (!closing) return activeId.value ?? 'new-tab'
    if (draft.value && !closing.check && !(await protectDraft())) return id
    const next = focusAfterClose(closing)
    tabs.value = tabs.value.filter((tab) => tab.id !== id)
    forgetFrame(id)
    limited.value = false
    if (activeId.value === id) activeId.value = next === 'new-tab' ? undefined : next
    if (!closing.check) void persist()
    else {
      returnTo = undefined
      mode.value = 'browse'
    }
    if (closing.opened) await api.browser.closeTab({ tabId: id })
    if (activeId.value && !closing.chat) await openGuest(activeId.value)
    return next
  }

  /** Enter im Adressfeld. */
  async function load(text: string): Promise<Opened | undefined> {
    const tab = active.value
    if (!tab) return undefined
    const source = sourceFromAddress(text)
    if (source === 'invalid-address') return settle(tab.id, { reason: 'invalid-address' }, text.trim())
    patch(tab.id, (item) => ({ ...item, source }))
    if (!tab.check) void persist()
    if (!tab.opened) return openGuest(tab.id)
    return settle(tab.id, await api.browser.navigate({ tabId: tab.id, action: { kind: 'load', source } }))
  }

  async function reload(): Promise<Opened | undefined> {
    const tab = active.value
    if (!tab) return undefined
    if (!tab.opened) return openGuest(tab.id)
    return settle(tab.id, await api.browser.navigate({ tabId: tab.id, action: { kind: 'reload' } }))
  }

  async function stop(): Promise<void> {
    const tab = active.value
    if (tab?.opened) await api.browser.navigate({ tabId: tab.id, action: { kind: 'stop' } })
  }

  async function go(direction: 'back' | 'forward'): Promise<void> {
    const tab = active.value
    if (tab?.opened) settle(tab.id, await api.browser.history({ tabId: tab.id, direction }))
  }

  /** Der Viewport des aktiven Tabs (design-studio/12); er kommt nach einem Neustart zurück. */
  function setViewport(viewport: Viewport): void {
    const tab = active.value
    if (!tab) return
    patch(tab.id, (item) => ({ ...item, viewport }))
    if (!tab.check) void persist()
  }

  /** Die Gastfläche meldet den Rahmen ihres Tabs; ein geschlossener Tab hat keinen. */
  function reportFrame(tabId: string, frame: GuestFrame): void {
    if (!tabs.value.some((tab) => tab.id === tabId)) return
    frames.value = new Map(frames.value).set(tabId, frame)
  }

  function forgetFrame(tabId: string): void {
    if (!frames.value.has(tabId)) return
    const next = new Map(frames.value)
    next.delete(tabId)
    frames.value = next
  }

  function setMode(next: BrowserMode): void {
    mode.value = next
  }

  /**
   * Verlässt den Markiermodus. Esc der App und das Ereignis `escape` aus dem Gast
   * gehen über `useBrowserMarkingStore().escape`, das zuerst die Auswahl leert (design-studio/13).
   */
  function escape(): boolean {
    if (mode.value === 'browse') return false
    mode.value = 'browse'
    return true
  }

  /**
   * Der Entwurf eines Kommentars am aktiven Tab (design-studio/15), mit Ziel und
   * gelesenem Stand der Rückmeldung; `null` verwirft ihn. Er überlebt einen Neustart (Q18).
   */
  function setDraft(text: string | null, note?: NoteDraftFields, origin?: StoredTab): void {
    if (text === null) draft.value = null
    else {
      const tab = origin ?? draft.value?.tab ?? storedTab(active.value)
      if (!tab) return
      const keep = note ?? draft.value?.note
      draft.value = { tab, text: text.slice(0, 2000), ...(keep && { note: keep }) }
    }
    void persist()
  }

  async function resumeDraft(): Promise<void> {
    const resume = draft.value?.tab
    if (!resume) return
    if (active.value?.opened && showsOrigin(active.value, resume)) return setViewport(resume.viewport)
    await openTab(resume.source, { ...resume, resume })
  }

  function onGuest(guest: GuestState): void {
    const tab = tabs.value.find((item) => item.id === guest.tabId)
    if (!tab) return
    const fresh = guest.documentEpoch > (tab.guest?.documentEpoch ?? 0)
    patch(tab.id, (item) => {
      const next = { ...item, guest, source: guest.url ? followedSource(item.source, guest.url) : item.source }
      if (!fresh) return next
      const { problem: _problem, newVersion: _newVersion, ...rest } = next
      return rest
    })
    if (fresh && !tab.check) void persist()
  }

  // Prototypen mit Dev-Browser (agent-driven-interactions/63): laden nur nach Übernahme bzw. `dev_refresh`.
  const { hold, sourceChanged, offerVersion, reloadViews } = createDevHolds({
    tabs: () => tabs.value,
    patch,
    reload: async (tabId) => void settle(tabId, await api.browser.navigate({ tabId, action: { kind: 'reload' } }))
  })

  /**
   * Die Datei des Tabs wurde gespeichert (gebündelt im Hauptprozess): neu laden,
   * außer ein Kommentar-Entwurf steht an diesem Tab oder er markiert gerade;
   * dann „Neue Version verfügbar“ (BR-06). Mit Dev-Browser lädt kein Tab des Prototyps von selbst (63).
   */
  function onSourceChanged(tabId: string): void {
    const tab = tabs.value.find((tab) => tab.id === tabId)
    if (!tab?.opened || sourceChanged(tab)) return
    const busy =
      (draft.value && showsOrigin(tab, draft.value.tab)) || (tabId === activeId.value && mode.value !== 'browse')
    if (busy) return patch(tabId, (item) => ({ ...item, newVersion: true }))
    void api.browser.navigate({ tabId, action: { kind: 'reload' } }).then((result) => settle(tabId, result))
  }

  function onClosed(tabId: string): void {
    patch(tabId, (tab) => ({ ...tab, opened: false }))
  }

  /**
   * Das Studio geht aus (erweiterungen/36): Seine Tabs fallen aus dem Fenster, ihre Gäste schließen; Chat-Tabs der
   * Vorschau bleiben. Der gemerkte Stand bleibt auf der Platte (kein `persist`); kommt das Studio wieder, liest
   * `restore` ihn neu.
   */
  function leaveStudio(): void {
    const kept = tabs.value.filter((tab) => tab.chat)
    if (kept.length === tabs.value.length) return
    for (const tab of tabs.value) if (!tab.chat && tab.opened) void api.browser.closeTab({ tabId: tab.id })
    tabs.value = kept
    if (!kept.some((tab) => tab.id === activeId.value)) activeId.value = undefined
    mode.value = 'browse'
    restoring = undefined
  }
  watch(
    () => pluginPageRuns(STUDIO_PAGE, usePluginRegisterStore().running),
    (runs) => {
      if (!runs) leaveStudio()
    }
  )

  /** Die Umgebung endet: ihre Gäste schließen, der Stand gilt für die nächste nicht. */
  function reset(): void {
    for (const tab of tabs.value) if (tab.opened) void api.browser.closeTab({ tabId: tab.id })
    tabs.value = []
    frames.value = new Map()
    activeId.value = undefined
    limited.value = false
    mode.value = 'browse'
    draft.value = null
    resetPersistence()
    returnTo = undefined
    restoring = undefined
  }

  const follow = followOnce(() => [
    ...followDraft(() => useViewStore().page === STUDIO_PAGE),
    api.browser.onSnapshotChanged((snapshot) => {
      if (snapshot.seq <= seq) return
      seq = snapshot.seq
      onGuest(snapshot.guest)
    }),
    api.browser.onClosed(({ tabId }) => onClosed(tabId)),
    api.browser.onSourceChanged(({ tabId }) => onSourceChanged(tabId)),
    reset
  ])

  return {
    tabs,
    activeId,
    active,
    frames,
    activeFrame,
    limited,
    mode,
    draft,
    unsaved,
    atDraft,
    resumeDraft,
    discardDraft,
    follow,
    restore,
    activate,
    openTab,
    onStudioTab,
    openCheckTab,
    hold,
    offerVersion,
    reloadViews,
    newTab,
    closeTab,
    load,
    reload,
    stop,
    back: () => go('back'),
    forward: () => go('forward'),
    setMode,
    setViewport,
    reportFrame,
    escape,
    nextGeneration: () => ++generation,
    /** Neu laden wie nach dem Speichern der Datei, etwa nach einem Ergebnis des Agenten (design-studio/18). */
    sourceChanged: onSourceChanged,
    setDraft
  }
})
