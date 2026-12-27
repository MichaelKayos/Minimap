/**
 * Port `BrowserHost` mit Electron (design-studio/10, ADR 0020, Spike 03): je Tab
 * ein Gast (`browser-guest.ts`) in der flüchtigen Partition seiner registrierten
 * Quelle (S9), Debugger ab dem ersten Laden (S16). Das Fenster nimmt seine Gäste
 * nicht mit: `closeScope` schließt sie am Ende des Fensterbereichs. Die
 * Quellpolicy greift über `GuestPolicy` (Ticket 11).
 */
import { session, type Session } from 'electron'
import { MAX_BROWSER_TABS, type BrowserHostEvent, type BrowserReason, type TabId } from '../../../shared/browser'
import type { Refused } from '../../../shared/file-problem'
import type { BrowserHost, BrowserOwner, DocumentRef, GuestAddress } from '../../ports/browser-host'
import type { Logger } from '../../ports/logger'
import { createGuest, type Guest, type GuestOptions } from './browser-guest'
import { createGuestPartitions } from './guest-partitions'
import type { GuestPolicy } from './guest-policy'
import { browserWindowOf } from './windows'

interface BrowserHostOptions {
  consoleLine?: (tabId: TabId, line: string) => void
  log: Pick<Logger, 'error'>
  /** Die Quellpolicy (`createSourcePolicy`, design-studio/11). */
  policy: GuestPolicy
  /** Das Fenster der Seite, die den Tab hält; `undefined`, wenn es weg ist. */
  windowOf?: GuestOptions['windowOf']
}

interface Tab {
  previewOrigin: string | undefined
  owner: BrowserOwner
  guest: Guest
  partition: string
  /** Die Vorbereitung der Partition, wie dieser Gast sie vorfand oder anstieß; nur sie entscheidet, ob er lädt. */
  prepared: Promise<Refused<BrowserReason> | undefined>
}

const refused = <R extends BrowserReason>(reason: R): Refused<R> => ({ reason })

/** Baut nichts von Electron beim Anlegen: `hostParts()` läuft vor „bereit“. */
export function electronBrowserHost({
  log,
  policy,
  windowOf = browserWindowOf,
  consoleLine
}: BrowserHostOptions): BrowserHost {
  const tabs = new Map<TabId, Tab>()
  const listeners = new Set<(event: BrowserHostEvent) => void>()
  const partitions = createGuestPartitions((name) => session.fromPartition(name).clearStorageData(), log.error)
  /**
   * Partitionen, deren Session ihre Haken schon hat (Electron gibt je Name dieselbe
   * Session), mit dem Ergebnis: Scheitert der Proxy, lädt dort kein Gast. Gemerkt
   * bleibt nur eine gelungene Vorbereitung; nach einer Ablehnung versucht es der
   * nächste Gast neu, sonst bliebe eine Partition aus dem Vorrat für immer gesperrt.
   */
  const prepared = new Map<string, Promise<Refused<BrowserReason> | undefined>>()

  /** Bereitet die Session einmal vor; wirft die Policy, ist das eine Ablehnung. */
  function prepare(
    partition: string,
    guestSession: Session,
    address: GuestAddress
  ): Promise<Refused<BrowserReason> | undefined> {
    const known = prepared.get(partition)
    if (known) return known
    const result = Promise.resolve()
      .then(() => policy.prepareSession(guestSession, address))
      .catch(() => refused('capability-unavailable'))
    prepared.set(partition, result)
    void result.then((refusal) => {
      if (refusal && prepared.get(partition) === result) prepared.delete(partition)
    })
    return result
  }

  const emit = (event: BrowserHostEvent): void => {
    for (const listener of [...listeners]) listener(event)
  }

  /** Ein Gast in der Partition der Quelle; registriert, bevor er lädt (Rechteck vor dem ersten Dokument). */
  function mount(owner: BrowserOwner, tabId: TabId, address: GuestAddress, startEpoch: number): Tab {
    const partition = policy.partitionOf(owner, address)
    const guestSession = session.fromPartition(partition)
    const ready = prepare(partition, guestSession, address)
    partitions.acquire(partition)
    const tab: Tab = {
      previewOrigin: address.kind === 'url' && address.isolation === tabId ? address.origin : undefined,
      owner,
      partition,
      prepared: ready,
      guest: createGuest({
        tabId,
        owner,
        session: guestSession,
        startEpoch,
        windowOf,
        emit,
        onGone: () => void ended(tabId, tab),
        onDebuggerAttached: (contents) => policy.debuggerAttached(contents)
      })
    }
    if (consoleLine)
      tab.guest.contents.on('console-message', (details) => {
        if (tabs.get(tabId) === tab) consoleLine(tabId, details.level + ' · ' + details.message.slice(0, 2000))
      })
    policy.prepareGuest(tab.guest.contents, address, () => tab.guest.blockNavigation())
    return tab
  }

  /** Der Gast endete von selbst: wie Schließen, ohne Abbau. */
  async function ended(tabId: TabId, tab: Tab): Promise<void> {
    if (tabs.get(tabId) !== tab) return
    tabs.delete(tabId)
    await free(tab.partition)
    emit({ kind: 'closed', tabId })
  }

  /** Abbau in fester Reihenfolge, dann die Partition freigeben (der letzte Tab leert sie). */
  async function retire(tab: Tab): Promise<void> {
    await tab.guest.close()
    await free(tab.partition)
  }

  /**
   * Gibt die Partition frei; ist sie unbenutzt und geleert, erfährt es die Policy.
   * Scheitert das Leeren, bekommt sie die Policy nicht zurück und vergibt sie nicht neu.
   */
  async function free(partition: string): Promise<void> {
    const cleared = await partitions.release(partition)
    if (cleared && ![...tabs.values()].some((tab) => tab.partition === partition)) await policy.released?.(partition)
  }

  async function load(tabId: TabId, tab: Tab, url: string): Promise<DocumentRef | Refused<BrowserReason>> {
    await partitions.ready(tab.partition)
    const unprepared = await tab.prepared
    if (tabs.get(tabId) !== tab) return refused('gone')
    if (unprepared) return unprepared
    // Steht die Abschottung des Gastes nicht, lädt er nicht (Interaktionsgast, Auftrag 03).
    const unfit = await policy.checkGuest?.(tab.guest.contents)
    if (tabs.get(tabId) !== tab) return refused('gone')
    if (unfit) return unfit
    return tab.guest.load(url)
  }

  /** Eine andere Quelle braucht eine andere Partition: Eine WebContents wechselt sie nicht, der Gast wird ersetzt. */
  async function replace(tabId: TabId, tab: Tab, address: GuestAddress): Promise<Tab> {
    const next = mount(tab.owner, tabId, address, tab.guest.epoch())
    const geometry = tab.guest.geometry()
    tabs.set(tabId, next)
    await retire(tab)
    if (geometry) next.guest.place(geometry)
    return next
  }

  async function close(tabId: TabId): Promise<void> {
    const tab = tabs.get(tabId)
    if (!tab) return
    tabs.delete(tabId)
    await retire(tab)
    emit({ kind: 'closed', tabId })
  }

  const tabOf = (tabId: TabId): Tab | undefined => tabs.get(tabId)

  return {
    network(tabId, receive) {
      const tab = tabOf(tabId)
      if (!tab?.previewOrigin) return
      return policy.network?.(session.fromPartition(tab.partition), tab.guest.id, tab.previewOrigin, receive)
    },
    async open(owner, { tabId, address }) {
      if (tabs.has(tabId)) return refused('failed')
      if ([...tabs.values()].filter((tab) => tab.owner.pageId === owner.pageId).length >= MAX_BROWSER_TABS)
        return refused('limit')
      const url = policy.urlOf(owner, address)
      if (typeof url !== 'string') return url
      if (!windowOf(owner)) return refused('gone')
      const tab = mount(owner, tabId, address, 0)
      tabs.set(tabId, tab)
      const result = await load(tabId, tab, url)
      // Abgewiesen: Die Studio-Seite vergisst den Tab, also auch hier weg (ohne `closed`, der Grund zählt).
      if ('reason' in result && tabs.get(tabId) === tab) {
        tabs.delete(tabId)
        await retire(tab)
      }
      return result
    },
    async navigate(tabId, action) {
      const tab = tabOf(tabId)
      if (!tab) return refused('gone')
      if (action.kind !== 'load') return tab.guest.navigate(action.kind)
      const url = policy.urlOf(tab.owner, action.address)
      if (typeof url !== 'string') return url
      const target =
        policy.partitionOf(tab.owner, action.address) === tab.partition
          ? tab
          : await replace(tabId, tab, action.address)
      return load(tabId, target, url)
    },
    place: (tabId, geometry) => tabOf(tabId)?.guest.place(geometry),
    freeze: (tabId) => tabOf(tabId)?.guest.freeze() ?? Promise.resolve(refused('gone')),
    hide: (tabId, frozenId) => tabOf(tabId)?.guest.hide(frozenId),
    thaw: (tabId) => tabOf(tabId)?.guest.thaw(),
    hitTest: (document, point) =>
      tabOf(document.tabId)?.guest.hitTest(document, point) ?? Promise.resolve(refused('gone')),
    describe: (node) => tabOf(node.tabId)?.guest.describe(node) ?? Promise.resolve(refused('gone')),
    outline: (node) => tabOf(node.tabId)?.guest.outline(node) ?? Promise.resolve(refused('gone')),
    anchor: (node) => tabOf(node.tabId)?.guest.anchor(node) ?? Promise.resolve(refused('gone')),
    candidates: (document) => tabOf(document.tabId)?.guest.candidates(document) ?? Promise.resolve(refused('gone')),
    pageFacts: (document, wanted) =>
      tabOf(document.tabId)?.guest.pageFacts(document, wanted) ?? Promise.resolve(refused('gone')),
    capture: (document, clip) =>
      tabOf(document.tabId)?.guest.capture(document, clip) ?? Promise.resolve(refused('gone')),
    press: (node, allowed) => tabOf(node.tabId)?.guest.press(node, allowed) ?? Promise.resolve(refused('gone')),
    interact: (document, action, allowed) =>
      tabOf(document.tabId)?.guest.interact(document, action, allowed) ?? Promise.resolve(refused('gone')),
    focusHost: (tabId) => tabOf(tabId)?.guest.focusHost(),
    close,
    async closeScope(owner) {
      const own = [...tabs].filter(([, tab]) => tab.owner.pageId === owner.pageId).map(([tabId]) => tabId)
      await Promise.all(own.map(close))
    },
    on(listener) {
      listeners.add(listener)
      return { dispose: () => void listeners.delete(listener) }
    },
    isGuest: (page) => [...tabs.values()].some((tab) => tab.guest.id === page.pageId)
  }
}
