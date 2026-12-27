/**
 * Der Browser-Host (Port `BrowserHost`) für Tests, von Hand bedient
 * (design-studio/09): dieselben Gründe und Dokumentgenerationen wie der Adapter
 * aus Ticket 10. Der Test löst aus, was sonst der Gast täte: Absturz, Esc im
 * Gast, eine abgewiesene Adresse, einen nicht erreichbaren Dev-Server.
 */
import { MAX_BROWSER_TABS, type BrowserHostEvent, type BrowserReason } from '../../src/shared/browser'
import { canonicalRoute, type ElementAnchor, type PageRect } from '../../src/shared/browser-marking'
import type { Refused } from '../../src/shared/file-problem'
import type {
  BrowserHost,
  BrowserOwner,
  DocumentRef,
  FrozenId,
  Geometry,
  GuestAddress,
  GuestControl
} from '../../src/main/ports/browser-host'

type GuestInteraction = Parameters<GuestControl>[1]
type PageInteraction = Extract<GuestInteraction, { kind: 'viewport' | 'scroll' }>
type FieldInteraction = Extract<GuestInteraction, { kind: 'type' | 'select' }>

/** Ein Element der nachgebauten Seite: Rahmen im Viewport, Rolle und Name. */
export interface FakeElement {
  backendNodeId: number
  role: string
  name: string
  box: PageRect
  testId?: string
  /** Nicht gerendert (`display: none`): ohne Box beim Wiederfinden (design-studio/19). */
  hidden?: boolean
  /** Was `interact` annimmt (agent-driven-interactions/62): einfaches Textfeld, Passwort, Auswahlliste mit Optionen. */
  field?: 'text' | 'password' | 'select'
  options?: readonly string[]
}

/** Die Seite jedes Tabs, solange der Test keine andere setzt. */
export const FAKE_PAGE: readonly FakeElement[] = [
  {
    backendNodeId: 1,
    role: 'button',
    name: 'Kunde anlegen',
    box: { x: 0, y: 0, width: 100, height: 30 },
    testId: 'create'
  },
  { backendNodeId: 2, role: 'searchbox', name: 'Suche', box: { x: 0, y: 40, width: 200, height: 30 } }
]

interface FakeTab {
  readonly owner: number
  readonly slot: number
  epoch: number
  history: GuestAddress[]
  index: number
  crashed: boolean
  frozen: FrozenId | undefined
  hidden: boolean
  geometry: Geometry | undefined
}

export interface FakeBrowserHost extends BrowserHost {
  /** Jeder Aufruf in Reihenfolge, etwa `freeze t1`, `hide t1 f1`, `thaw t1`. */
  readonly calls: string[]
  /** Die angenommenen Geometrien je Tab (ältere Generationen sind verworfen). */
  placements(tabId: string): Geometry[]
  /** Die offenen Tabs mit ihrem Platz. */
  tabs(): { tabId: string; owner: number; slot: number; epoch: number }[]
  /** Adressen, deren Laden mit `reason` scheitert, etwa `blocked-origin` oder `failed` (Dev-Server aus). */
  reject(match: (address: GuestAddress) => boolean, reason: BrowserReason): void
  /** Der Renderer des Tabs stürzt ab. */
  crash(tabId: string): void
  /** Esc im Gast. */
  escape(tabId: string): void
  /** Der Debugger löst sich. */
  detach(tabId: string): void
  /** Ein Link in der Seite: ein neues Dokument im Verlauf des Gastes, ohne Aufruf von außen. */
  follow(tabId: string, address: GuestAddress): void
  /** Die Elemente der Seite für Hit-Test, Anker und Elementliste (sonst `FAKE_PAGE`). */
  setPage(elements: readonly FakeElement[]): void
  /** Hält Eingaben (`interact`) und Elementlisten an, bis der Test sie freigibt: ein verzögerter Browser-Port. */
  hold(): () => void
}

interface FakeOptions {
  /** Nach einem Absturz antworten Aufrufe an CDP nie (wie ein Adapter ohne Schutz). */
  hangsAfterCrash?: boolean
}

const refused = <R extends BrowserReason>(reason: R): Refused<R> => ({ reason })

/** Die Adresse des Dokuments: eine Datei als Pfad relativ zur Umgebung, eine URL ganz. */
const addressOf = (address: GuestAddress): string =>
  address.kind === 'file' ? address.entry : `${address.origin}${address.route}`

export function fakeBrowserHost({ hangsAfterCrash = false }: FakeOptions = {}): FakeBrowserHost {
  const tabs = new Map<string, FakeTab>()
  const placed = new Map<string, Geometry[]>()
  const listeners = new Set<(event: BrowserHostEvent) => void>()
  const rejections: { match: (address: GuestAddress) => boolean; reason: BrowserReason }[] = []
  const calls: string[] = []
  let frozenCount = 0
  let page: readonly FakeElement[] = FAKE_PAGE
  let held: Promise<void> | undefined
  const inside = (box: PageRect, point: { x: number; y: number }) =>
    point.x >= box.x && point.x < box.x + box.width && point.y >= box.y && point.y < box.y + box.height
  const elementOf = (backendNodeId: number) => page.find((element) => element.backendNodeId === backendNodeId)
  const viewportOf = (tab: FakeTab) => {
    const geometry = tab.geometry
    if (!geometry || !('rect' in geometry)) return { width: 0, height: 0 }
    return geometry.layout ?? { width: geometry.rect.width, height: geometry.rect.height }
  }
  function anchorOf(tab: FakeTab, element: FakeElement): ElementAnchor {
    const address = tab.history[tab.index]
    return {
      route: canonicalRoute(address ? addressOf(address).replace(/^(?!https?:)/u, 'file:///') : ''),
      viewport: viewportOf(tab),
      tag: element.role === 'button' ? 'button' : 'input',
      role: element.role,
      name: element.name,
      ...(element.testId === undefined ? {} : { testId: element.testId }),
      classes: [],
      ancestors: [{ role: 'main', name: '' }],
      path: ['div', 'main', 'body'],
      box: element.box,
      styles: { display: 'block' },
      keys: page.flatMap((item) => (item.testId === undefined ? [] : [item.testId]))
    }
  }

  const emit = (event: BrowserHostEvent): void => {
    for (const listener of [...listeners]) listener(event)
  }
  const rejection = (address: GuestAddress) => rejections.find(({ match }) => match(address))?.reason

  /** Laden, Zurück und Vor im Verlauf des Tabs; der Grund, wenn es nicht geht. Neu laden bleibt, wo es ist. */
  function move(tab: FakeTab, action: Parameters<BrowserHost['navigate']>[1]): BrowserReason | undefined {
    if (action.kind === 'load') {
      const reason = rejection(action.address)
      if (reason) return reason
      tab.history = [...tab.history.slice(0, tab.index + 1), action.address]
      tab.index = tab.history.length - 1
      return undefined
    }
    if (action.kind !== 'back' && action.kind !== 'forward') return undefined
    const next = tab.index + (action.kind === 'back' ? -1 : 1)
    if (next < 0 || next >= tab.history.length) return 'failed'
    tab.index = next
    return undefined
  }

  function commit(tabId: string, tab: FakeTab): DocumentRef {
    tab.epoch += 1
    tab.crashed = false
    const document = { tabId, documentEpoch: tab.epoch }
    const address = tab.history[tab.index]
    emit({ kind: 'loading', tabId, loading: true })
    emit({
      kind: 'document',
      document,
      url: address ? addressOf(address) : '',
      title: '',
      canGoBack: tab.index > 0,
      canGoForward: tab.index < tab.history.length - 1
    })
    emit({ kind: 'loading', tabId, loading: false })
    return document
  }

  /** Eine Abfrage über CDP: abgestürzt, hängend oder für eine alte Generation. */
  function cdp<T>(document: DocumentRef, answer: (tab: FakeTab) => T | Refused<BrowserReason>) {
    const tab = tabs.get(document.tabId)
    if (!tab) return Promise.resolve(refused('gone'))
    if (tab.crashed) return hangsAfterCrash ? new Promise<never>(() => {}) : Promise.resolve(refused('crashed'))
    if (document.documentEpoch !== tab.epoch) return Promise.resolve(refused('stale-document'))
    return Promise.resolve(answer(tab))
  }

  /** Layoutgröße und Scrollen: ohne Element der Seite. */
  function pageInteraction(tab: FakeTab, action: PageInteraction, at: string): true {
    if (action.kind === 'scroll') {
      calls.push(`interact ${at} ${action.deltaY}${action.at ? ` @${action.at.x},${action.at.y}` : ''}`)
      return true
    }
    if (tab.geometry && 'rect' in tab.geometry)
      tab.geometry = { ...tab.geometry, layout: { width: action.width, height: action.height } }
    calls.push(`interact ${at} ${action.width}x${action.height}`)
    return true
  }

  /** Text in ein einfaches Feld oder genau eine Option einer Auswahlliste nach ihrem Namen. */
  function fieldInteraction(action: FieldInteraction, at: string): true | Refused<BrowserReason> {
    const element = elementOf(action.node)
    if (action.kind === 'type') {
      if (element?.field !== 'text') return refused<BrowserReason>('failed')
      calls.push(`interact ${at} ${action.node} ${action.text.length}`)
      return true
    }
    const found = (element?.field === 'select' ? (element.options ?? []) : []).filter(
      (option) => option.trim() === action.label.trim()
    )
    if (found.length !== 1) return refused<BrowserReason>('failed')
    calls.push(`interact ${at} ${action.node}`)
    return true
  }

  function close(tabId: string): void {
    if (!tabs.delete(tabId)) return
    emit({ kind: 'closed', tabId })
  }

  return {
    calls,
    placements: (tabId) => placed.get(tabId) ?? [],
    tabs: () => [...tabs].map(([tabId, tab]) => ({ tabId, owner: tab.owner, slot: tab.slot, epoch: tab.epoch })),
    reject(match, reason) {
      rejections.push({ match, reason })
    },
    crash(tabId) {
      const tab = tabs.get(tabId)
      if (!tab) return
      tab.crashed = true
      emit({ kind: 'crashed', tabId })
    },
    escape: (tabId) => emit({ kind: 'escape', tabId }),
    detach: (tabId) => emit({ kind: 'debugger-detached', tabId }),
    setPage(elements) {
      page = elements
    },
    hold() {
      let release = () => {}
      held = new Promise<void>((resolve) => (release = resolve))
      return () => {
        held = undefined
        release()
      }
    },
    follow(tabId, address) {
      const tab = tabs.get(tabId)
      if (!tab) return
      tab.history = [...tab.history.slice(0, tab.index + 1), address]
      tab.index = tab.history.length - 1
      commit(tabId, tab)
    },

    async open(owner: BrowserOwner, { tabId, slot, address }) {
      calls.push(`open ${tabId}${address.isolation === undefined ? '' : ` isolated ${address.isolation}`}`)
      if (tabs.has(tabId)) return refused('failed')
      const own = [...tabs.values()].filter((tab) => tab.owner === owner.pageId)
      if (own.length >= MAX_BROWSER_TABS) return refused('limit')
      const reason = rejection(address)
      if (reason) return refused(reason)
      const tab: FakeTab = {
        owner: owner.pageId,
        slot,
        epoch: 0,
        history: [address],
        index: 0,
        crashed: false,
        frozen: undefined,
        hidden: false,
        geometry: undefined
      }
      tabs.set(tabId, tab)
      return commit(tabId, tab)
    },
    async navigate(tabId, action) {
      calls.push(`navigate ${tabId} ${action.kind}`)
      const tab = tabs.get(tabId)
      if (!tab) return refused('gone')
      if (action.kind === 'stop') {
        emit({ kind: 'loading', tabId, loading: false })
        return { tabId, documentEpoch: tab.epoch }
      }
      const moved = move(tab, action)
      if (moved) return refused(moved)
      const address = tab.history[tab.index]
      const reason = address && rejection(address)
      return reason ? refused(reason) : commit(tabId, tab)
    },
    place(tabId, geometry) {
      const tab = tabs.get(tabId)
      if (!tab || (tab.geometry && tab.geometry.generation >= geometry.generation)) return
      tab.geometry = geometry
      placed.set(tabId, [...(placed.get(tabId) ?? []), geometry])
    },
    freeze(tabId) {
      calls.push(`freeze ${tabId}`)
      const tab = tabs.get(tabId)
      if (!tab) return Promise.resolve(refused('gone'))
      if (tab.frozen) return Promise.resolve(refused('busy'))
      return cdp({ tabId, documentEpoch: tab.epoch }, () => {
        if (!tab.geometry || !('rect' in tab.geometry)) return refused('hidden')
        tab.frozen = `f${++frozenCount}`
        const { width, height } = tab.geometry.rect
        return {
          frozenId: tab.frozen,
          document: { tabId, documentEpoch: tab.epoch },
          size: { width, height },
          viewport: viewportOf(tab),
          jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9])
        }
      })
    },
    hide(tabId, frozenId) {
      calls.push(`hide ${tabId} ${frozenId}`)
      const tab = tabs.get(tabId)
      if (tab?.frozen === frozenId) tab.hidden = true
    },
    thaw(tabId) {
      calls.push(`thaw ${tabId}`)
      const tab = tabs.get(tabId)
      if (!tab) return
      tab.frozen = undefined
      tab.hidden = false
    },
    hitTest: (document, point) =>
      cdp(document, () => {
        calls.push(`hit ${document.tabId} ${point.x},${point.y}`)
        const hit = page.findLast((element) => inside(element.box, point))
        return hit ? { ...document, backendNodeId: hit.backendNodeId } : refused('failed')
      }),
    outline: (node) => cdp(node, () => elementOf(node.backendNodeId)?.box ?? refused<BrowserReason>('failed')),
    anchor: (node) =>
      cdp(node, (tab) => {
        const element = elementOf(node.backendNodeId)
        return element ? { anchor: anchorOf(tab, element), box: element.box } : refused('failed')
      }),
    // Angehalten (`hold`) kommt die schon gelesene Liste erst später zurück: ein Dokument kann inzwischen wechseln.
    candidates: async (document) => {
      const answer = await cdp(document, () =>
        page.map(({ backendNodeId, role, name }) => ({ backendNodeId, role, name }))
      )
      if (held) await held
      return answer
    },
    // Die Seite für das Wiederfinden: dieselben Felder wie der Anker, verborgene Elemente ohne Box.
    pageFacts: (document) =>
      cdp(document, (tab) => {
        calls.push(`facts ${document.tabId}`)
        return {
          route: anchorOf(tab, page[0] ?? FAKE_PAGE[0]!).route,
          viewport: viewportOf(tab),
          keys: page.flatMap((item) => (item.testId === undefined ? [] : [item.testId])),
          opaque: false,
          elements: page.map((element) => {
            const { tag, role, name, testId, classes, ancestors, path, box } = anchorOf(tab, element)
            return {
              backendNodeId: element.backendNodeId,
              ...{ tag, role, name, classes, ancestors, path },
              ...(testId === undefined ? {} : { testId }),
              ...(element.hidden ? {} : { box })
            }
          })
        }
      }),
    describe: (node) =>
      cdp(node, () => ({
        role: 'button',
        name: 'Kunde anlegen',
        ancestors: [{ role: 'main', name: '' }],
        box: { x: 0, y: 0, width: 100, height: 30 },
        styles: { display: 'inline-flex' }
      })),
    // Gerätepixel mit Skalierung 2; eingefroren schneidet sie aus dem Bild, verborgen ohne Bild: hidden.
    capture: (document, clip) =>
      cdp(document, (tab) =>
        (tab.hidden && !tab.frozen) || !tab.geometry || !('rect' in tab.geometry)
          ? refused('hidden')
          : {
              png: new Uint8Array([0x89]),
              size: { width: clip.width * 2, height: clip.height * 2 },
              viewport: viewportOf(tab),
              scale: 2
            }
      ),
    press: (node) =>
      cdp(node, () => {
        calls.push(`press ${node.tabId} ${node.backendNodeId}`)
        return elementOf(node.backendNodeId) ? true : refused<BrowserReason>('failed')
      }),
    // Wie der Adapter: erst Dokument und Freigabe direkt vor der Eingabe, dann nur passende Felder, nie ein Wert zurück.
    async interact(document, action, allowed) {
      if (held) await held
      return cdp(document, (tab) => {
        if (!allowed()) return refused<BrowserReason>('blocked-origin')
        const at = `${document.tabId} ${action.kind}`
        if (action.kind === 'viewport' || action.kind === 'scroll') return pageInteraction(tab, action, at)
        return fieldInteraction(action, at)
      })
    },
    focusHost(tabId) {
      calls.push(`focus ${tabId}`)
    },
    async close(tabId) {
      calls.push(`close ${tabId}`)
      close(tabId)
    },
    async closeScope(owner) {
      calls.push(`close-scope ${owner.pageId}`)
      for (const [tabId, tab] of [...tabs]) if (tab.owner === owner.pageId) close(tabId)
    },
    on(listener) {
      listeners.add(listener)
      return { dispose: () => void listeners.delete(listener) }
    },
    isGuest: () => false
  }
}
