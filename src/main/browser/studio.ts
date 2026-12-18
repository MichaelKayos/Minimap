/**
 * Die Browser-Tabs des Studios im Hauptprozess (design-studio/09): welcher Tab
 * welchem Fenster gehört, welcher Platz frei ist, der Stand je Gast mit
 * Sequenznummer (Verlauf aus dem Gast, design-studio/10) und was nach einem
 * Neustart zurückkommt. Jede Quelle wird vor dem Laden aufgelöst
 * (`sources.ts`, design-studio/11); die Datei eines Tabs wird beobachtet, ihr
 * Speichern meldet `browser.sourceChanged` gebündelt. Electron kennt nur der
 * Host (Port `BrowserHost`).
 */
import { basename, dirname, join } from 'node:path'
import {
  MAX_BROWSER_TABS,
  applyHostEvent,
  emptyGuest,
  readStoredBrowserTabs,
  type BrowserReason,
  type GuestState,
  type StoredBrowserTabs,
  type TabId,
  type TabSource,
  type ViewportSize
} from '../../shared/browser'
import type { CaptureResult } from '../../shared/browser-capture'
import type { ElementCandidate, MarkedElement, PageRect } from '../../shared/browser-marking'
import type { AbsolutePath } from '../../shared/brands'
import type { AnchorFacts, TargetMatch } from '../../shared/studio/reanchor'
import { browser } from '../../shared/contract/browser'
import type { Refused } from '../../shared/file-problem'
import { isRecord } from '../../shared/util/as-object'
import { collect } from '../../shared/util/collect'
import { publish } from '../page/publish'
import type { ConnectionScope } from '../page/connection-scope'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { BrowserHost, CssPoint, DocumentRef, FrozenId, Geometry, GuestAddress } from '../ports/browser-host'
import type { CaptureStore } from '../ports/capture-store'
import type { Disposable } from '../ports/disposable'
import type { FileWatch, FileWatcher } from '../ports/file-watcher'
import type { Logger } from '../ports/logger'
import type { WindowConnection } from '../ports/connection'
import { createCaptures } from './captures'
import { createCheckRun, type CheckRun, type CheckTabView } from './check-run'
import { createMarking, type HoverHit } from './marking'
import type { ResolveSource } from './sources'

type Owner = Pick<WindowConnection, 'id' | 'pageId' | 'isClosed' | 'send'>

interface OwnedTab {
  owner: Owner
  slot: number
  guest: GuestState
  /** Der Prototyp des Tabs: Seine Session bestimmt die Wurzel einer Datei (S12). */
  prototypeId: string | undefined
  /** Die Beobachtung der Datei des Tabs, solange er eine zeigt. */
  watching: FileWatch | undefined
  /** Der Prüftab (design-studio/20): eigene flüchtige Partition, nie gespeichert. */
  check: boolean
  chat: boolean
  /** Was er zuletzt geladen hat. */
  source: TabSource | undefined
  /** Die Wurzel der Datei, die er zuletzt geladen hat (S12). */
  root: string | undefined
}

/** So lange sammelt die App Meldungen zur Datei eines Tabs; erst nach Ruhe lädt er neu (gebündelt). */
const SOURCE_COLLECT_MS = 200

type Opened = { documentEpoch: number } | Refused<BrowserReason>
type FrozenGuest =
  | { frozenId: FrozenId; documentEpoch: number; viewport: ViewportSize; jpeg: Uint8Array }
  | Refused<BrowserReason>
type Answer<T> = T | Refused<BrowserReason>
/** Ein Punkt im Viewport eines Tabs, mit der Generation des Dokuments, das die Oberfläche sieht. */
interface PagePoint {
  tabId: TabId
  documentEpoch: number
  point: CssPoint
}

export interface BrowserStudio extends Disposable {
  tabKind(id: TabId): 'chat' | 'studio' | undefined
  openTab(
    owner: Owner,
    tab: {
      tabId: TabId
      source: TabSource
      prototypeId?: string | undefined
      check?: boolean | undefined
      chat?: boolean | undefined
    }
  ): Promise<Opened>
  /** Der Prüftab mit dieser Kennung; `undefined` für jeden anderen Tab (design-studio/20). */
  checkTab(tabId: TabId): CheckTabView | undefined
  navigate(
    owner: Owner,
    tabId: TabId,
    action: { kind: 'load'; source: TabSource } | { kind: 'reload' | 'stop' },
    allowed?: () => boolean
  ): Promise<Opened>
  history(owner: Owner, tabId: TabId, direction: 'back' | 'forward'): Promise<Opened>
  closeTab(owner: Owner, tabId: TabId): Promise<void>
  place(owner: Owner, tabId: TabId, geometry: Geometry): void
  freeze(owner: Owner, tabId: TabId): Promise<FrozenGuest>
  hide(owner: Owner, tabId: TabId, frozenId: FrozenId): void
  thaw(owner: Owner, tabId: TabId): void
  /** Markieren (design-studio/13): Treffer unter dem Zeiger, ohne Eingabe an die Seite. */
  hover(owner: Owner, at: PagePoint): Promise<Answer<HoverHit>>
  pick(owner: Owner, at: PagePoint): Promise<Answer<MarkedElement>>
  pickNode(
    owner: Owner,
    node: { tabId: TabId; documentEpoch: number; backendNodeId: number }
  ): Promise<Answer<MarkedElement>>
  candidates(owner: Owner, document: DocumentRef): Promise<Answer<ElementCandidate[]>>
  /** Die Ziele der Rückmeldungen wiederfinden (design-studio/19). */
  reanchor(owner: Owner, document: DocumentRef & { anchors: AnchorFacts[] }): Promise<Answer<TargetMatch[]>>
  /** Aufnahme eines Bereichs in die lokale Ablage der Umgebung `root` (design-studio/14). */
  capture(
    owner: Owner,
    root: AbsolutePath,
    area: { tabId: TabId; documentEpoch: number; rect: PageRect }
  ): Promise<CaptureResult>
  /** Löscht eine Aufnahme, die keine Rückmeldung bekam (design-studio/15). */
  discardCapture(root: AbsolutePath, captureId: string): Promise<void>
  /** Ordnet die Aufnahme der gespeicherten Rückmeldung zu, nur in den App-Daten (design-studio/14). */
  linkCapture(root: AbsolutePath, captureId: string, noteId: string): Promise<void>
  /** Löscht die Aufnahmen einer gelöschten Rückmeldung. */
  removeNoteCaptures(root: AbsolutePath, noteId: string): Promise<void>
  restore(root: AbsolutePath): StoredBrowserTabs
  save(root: AbsolutePath, stored: StoredBrowserTabs): boolean
  /** Ob die Seite ein Gast ist: Die Wächter der App-Seiten lassen ihn aus (S9). */
  isGuest(page: Pick<WindowConnection, 'pageId'>): boolean
  /** Ein Schritt des Studio-Werkzeugs im Prüftab (design-studio/20). */
  runCheck: CheckRun['run']
  /** Die Ereignisse der Gäste (Schließen, Absturz) für die Prüftab-Freigabe. */
  onHostEvent: BrowserHost['on']
}

interface Dependencies {
  host: BrowserHost
  appData: AppData
  scopeOf(page: Pick<WindowConnection, 'id' | 'isClosed'>): ConnectionScope
  log: Pick<Logger, 'error'>
  /** Löst eine Quelle auf oder weist sie ab (design-studio/11). */
  resolve: ResolveSource
  chat?: { resolve: ResolveSource; captureStore: CaptureStore }
  /** Beobachtet die Datei eines Tabs (Neuladen beim Speichern). */
  watcher: FileWatcher
  /** Die lokale Ablage der Aufnahmen (design-studio/14); ohne sie ergibt eine Aufnahme `unavailable`. */
  captureStore?: CaptureStore
}

const gone: Refused<'gone'> = { reason: 'gone' }

export function createBrowserStudio({
  host,
  appData,
  scopeOf,
  log,
  resolve,
  chat,
  watcher,
  captureStore
}: Dependencies): BrowserStudio {
  const tabs = new Map<TabId, OwnedTab>()
  /** Fenster, deren Bereich schon das Schließen ihrer Tabs trägt. */
  const tracked = new WeakSet<ConnectionScope>()
  let seq = 0
  const marking = createMarking(host)
  const temporary = chat ? createCaptures({ host, store: chat.captureStore }) : undefined
  const captures = captureStore ? createCaptures({ host, store: captureStore }) : undefined
  // Erst beim ersten Schritt gefragt: `studio` steht dann.
  const checks = createCheckRun({
    host,
    studio: {
      checkTab: (tabId) => studio.checkTab(tabId),
      navigate: (owner, tabId, action, allowed) => studio.navigate(owner, tabId, action, allowed),
      capture: (owner, root, area) => studio.capture(owner, root, area)
    },
    now: () => Date.now()
  })

  function send(tab: OwnedTab): void {
    publish(tab.owner, browser.snapshotChanged, { seq: ++seq, guest: tab.guest })
  }

  const listening = host.on((event) => {
    const tabId = 'document' in event ? event.document.tabId : event.tabId
    const tab = tabs.get(tabId)
    if (!tab) return
    if (event.kind === 'escape') return publish(tab.owner, browser.escape, { tabId })
    if (event.kind === 'closed') {
      forget(tabId, tab)
      return publish(tab.owner, browser.closed, { tabId })
    }
    const next = applyHostEvent(tab.guest, event)
    if (!next) return
    tab.guest = next
    send(tab)
  })

  /** Der Tab ist weg: seine Beobachtung endet mit ihm. */
  function forget(tabId: TabId, tab: OwnedTab): void {
    tab.watching?.close()
    tab.watching = undefined
    if (tabs.get(tabId) === tab) tabs.delete(tabId)
  }

  /** Beobachtet die Datei, die der Tab zeigt; eine Dev-URL steuert ihr HMR selbst. */
  function watchSource(tabId: TabId, tab: OwnedTab, address: GuestAddress): void {
    tab.watching?.close()
    tab.watching = undefined
    if (address.kind !== 'file') return
    const file = join(address.root, ...address.entry.split('/'))
    const changed = collect(
      SOURCE_COLLECT_MS,
      () => {
        if (tabs.get(tabId) === tab) publish(tab.owner, browser.sourceChanged, { tabId })
      },
      { restart: true }
    )
    const watch = watcher.watch(dirname(file), { depth: 0, keep: [{ depth: 0, name: basename(file) }] }, (event) => {
      if (event.kind === 'touched' || event.kind === 'rescan') changed.touch()
      else if (event.kind === 'error') log.error('Datei eines Browser-Tabs beobachten', event.message)
    })
    tab.watching = {
      close: () => {
        changed.cancel()
        watch.close()
      }
    }
  }

  /** Löst die Quelle auf und lädt sie; danach beobachtet der Tab, was er zeigt. */
  async function loadSource(
    tabId: TabId,
    tab: OwnedTab,
    source: TabSource,
    start: (address: GuestAddress) => Promise<DocumentRef | Refused<BrowserReason>>
  ): Promise<Opened> {
    const resolved = await (tab.chat && chat ? chat.resolve : resolve)(tab.owner, source, tab.prototypeId)
    // Beim Auflösen kann der Fensterbereich enden oder die Kennung neu
    // vergeben werden. Ein später Abschluss darf keinen Gast mehr anlegen.
    if (tabs.get(tabId) !== tab || tab.owner.isClosed()) return gone
    if ('reason' in resolved) return resolved
    // Der Prüftab behält seine eigene Partition, auch beim Laden einer anderen Route (S9).
    const address: GuestAddress = tab.check ? { ...resolved, isolation: tabId } : resolved
    const result = await start(address)
    if (tabs.get(tabId) !== tab) return gone
    if (!('reason' in result)) {
      tab.source = source
      tab.root = address.kind === 'file' ? address.root : undefined
    }
    if (!('reason' in result)) watchSource(tabId, tab, address)
    return settle(tab, result)
  }

  /**
   * Beim Neuladen einer Datei: Gilt für ihren Prototyp inzwischen eine andere Wurzel (neue
   * Session, Worktree entfernt, S12), lädt der Tab sie dort neu, mit Handler und Beobachtung.
   */
  async function movedFile(tab: OwnedTab): Promise<TabSource | undefined> {
    if (tab.source?.kind !== 'file') return undefined
    const resolved = await resolve(tab.owner, tab.source, tab.prototypeId)
    return 'reason' in resolved || resolved.kind !== 'file' || resolved.root === tab.root ? undefined : tab.source
  }

  function owned(owner: Owner, tabId: TabId): OwnedTab | undefined {
    const tab = tabs.get(tabId)
    return tab && tab.owner.id === owner.id ? tab : undefined
  }

  function freeSlot(owner: Owner): number | undefined {
    const used = new Set([...tabs.values()].filter((tab) => tab.owner.id === owner.id).map((tab) => tab.slot))
    return Array.from({ length: MAX_BROWSER_TABS }, (_, slot) => slot).find((slot) => !used.has(slot))
  }

  /** Das Ende des Fensterbereichs schließt seine Gäste: Das Fenster nimmt sie nicht mit (Spike 03). */
  function track(owner: Owner): void {
    const scope = scopeOf(owner)
    if (tracked.has(scope)) return
    tracked.add(scope)
    scope.own({
      dispose: () => {
        for (const [tabId, tab] of [...tabs]) if (tab.owner.id === owner.id) forget(tabId, tab)
        host.closeScope(owner).catch((error: unknown) => log.error('Browser-Tabs des Fensters schließen', error))
      }
    })
  }

  /** Nach einem Dokument: der Verlauf und die Generation stehen im Stand. */
  function settle(tab: OwnedTab, result: DocumentRef | Refused<BrowserReason>): Opened {
    if ('reason' in result) return result
    send(tab)
    return { documentEpoch: result.documentEpoch }
  }

  const studio: BrowserStudio = {
    tabKind(id) {
      const tab = tabs.get(id)
      if (tab) return tab.chat ? 'chat' : 'studio'
    },
    async openTab(owner, { tabId, source, prototypeId, check = false, chat: ephemeral = false }) {
      if (owner.isClosed()) return gone
      if (tabs.has(tabId)) return { reason: 'failed' }
      const slot = freeSlot(owner)
      if (slot === undefined) return { reason: 'limit' }
      track(owner)
      const guest = emptyGuest(tabId)
      const tab: OwnedTab = {
        owner,
        slot,
        guest,
        prototypeId,
        watching: undefined,
        check,
        chat: ephemeral,
        source: undefined,
        root: undefined
      }
      tabs.set(tabId, tab)
      const result = await loadSource(tabId, tab, source, (address) => host.open(owner, { tabId, slot, address }))
      if ('reason' in result) forget(tabId, tab)
      return result
    },
    checkTab(tabId) {
      const tab = tabs.get(tabId)
      return tab?.check ? { owner: tab.owner, guest: tab.guest, source: tab.source } : undefined
    },
    async navigate(owner, tabId, action, allowed) {
      const tab = owned(owner, tabId)
      if (!tab) return gone
      const load = (source: TabSource) =>
        loadSource(tabId, tab, source, (address) =>
          allowed && !allowed() ? Promise.resolve(gone) : host.navigate(tabId, { kind: 'load', address })
        )
      if (action.kind === 'load') return load(action.source)
      const moved = action.kind === 'reload' ? await movedFile(tab) : undefined
      return moved ? load(moved) : settle(tab, await host.navigate(tabId, action))
    },
    async history(owner, tabId, direction) {
      const tab = owned(owner, tabId)
      if (!tab) return gone
      return settle(tab, await host.navigate(tabId, { kind: direction }))
    },
    async closeTab(owner, tabId) {
      const tab = owned(owner, tabId)
      if (!tab) return
      forget(tabId, tab)
      await host.close(tabId)
    },
    place(owner, tabId, geometry) {
      if (owned(owner, tabId)) host.place(tabId, geometry)
    },
    async freeze(owner, tabId) {
      if (!owned(owner, tabId)) return gone
      const frozen = await host.freeze(tabId)
      if ('reason' in frozen) return frozen
      return {
        frozenId: frozen.frozenId,
        documentEpoch: frozen.document.documentEpoch,
        viewport: frozen.viewport,
        jpeg: frozen.jpeg,
        ...(frozen.scroll && { scroll: frozen.scroll })
      }
    },
    hide(owner, tabId, frozenId) {
      if (owned(owner, tabId)) host.hide(tabId, frozenId)
    },
    thaw(owner, tabId) {
      if (owned(owner, tabId)) host.thaw(tabId)
    },
    hover: async (owner, { tabId, documentEpoch, point }) =>
      owned(owner, tabId) ? marking.hover(tabId, documentEpoch, point) : gone,
    pick: async (owner, { tabId, documentEpoch, point }) =>
      owned(owner, tabId) ? marking.pick(tabId, documentEpoch, point) : gone,
    pickNode: async (owner, { tabId, documentEpoch, backendNodeId }) =>
      owned(owner, tabId) ? marking.pickNode(tabId, documentEpoch, backendNodeId) : gone,
    candidates: async (owner, { tabId, documentEpoch }) =>
      owned(owner, tabId) ? marking.candidates(tabId, documentEpoch) : gone,
    reanchor: async (owner, { tabId, documentEpoch, anchors }) =>
      owned(owner, tabId) ? marking.reanchor(tabId, documentEpoch, anchors) : gone,
    capture: async (owner, root, { tabId, documentEpoch, rect }) => {
      const tab = owned(owner, tabId)
      if (!tab) return gone
      const store = tab.chat ? temporary : captures
      return store ? store.capture(root, { tabId, documentEpoch }, rect) : { reason: 'unavailable' }
    },
    async discardCapture(root, captureId) {
      await captures?.discard(root, captureId)
    },
    async linkCapture(root, captureId, noteId) {
      await captures?.link(root, captureId, noteId)
    },
    async removeNoteCaptures(root, noteId) {
      await captures?.removeLinked(root, noteId)
    },
    restore(root) {
      try {
        const stored: unknown = appData.read(APP_FILES.browserTabs)
        return readStoredBrowserTabs(isRecord(stored) ? stored[root] : undefined)
      } catch (error) {
        log.error('Browser-Tabs lesen', error)
        return readStoredBrowserTabs(undefined)
      }
    },
    save(root, stored) {
      try {
        // Bei einer neueren Dateifassung ruft der Adapter die Änderung nicht auf.
        let written = false
        appData.update(APP_FILES.browserTabs, (current) => {
          const next = isRecord(current) ? { ...current } : {}
          if (stored.tabs.length || stored.draft) next[root] = stored
          else delete next[root]
          written = true
          return next
        })
        return written
      } catch (error) {
        log.error('Browser-Tabs merken', error)
        return false
      }
    },
    isGuest: (page) => host.isGuest(page),
    runCheck: (...step) => checks.run(...step),
    onHostEvent: (listener) => host.on(listener),
    dispose: () => {
      listening.dispose()
      for (const [tabId, tab] of [...tabs]) forget(tabId, tab)
    }
  }
  return studio
}
