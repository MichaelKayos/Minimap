/**
 * Ein Gast des Studios: eine `WebContentsView` mit Debugger (design-studio/10,
 * ADR 0020, Spike 03). Hält Dokumentgeneration, Absturz, Lage und Einfrieren und
 * baut sich in fester Reihenfolge ab. Was mehrere Gäste betrifft (Tabs eines
 * Fensters, Partitionen), entscheidet `browser-host.ts`.
 */
import { View, WebContentsView, type BrowserWindow, type Session, type WebContents } from 'electron'
import type { BrowserHostEvent, BrowserReason, NodeRef, TabId, ViewportSize } from '../../../shared/browser'
import type { ElementAnchor, ElementCandidate, PageRect } from '../../../shared/browser-marking'
import type { Refused } from '../../../shared/file-problem'
import type { PageFacts, PageWanted } from '../../../shared/studio/reanchor'
import type {
  BrowserOwner,
  CaptureBytes,
  CssPoint,
  CssRect,
  DocumentRef,
  ElementFacts,
  FrozenId,
  FrozenView,
  Geometry
} from '../../ports/browser-host'
import { CAPTURE_LIMIT_MS, CDP_LIMIT_MS, createCdpGate, isRefused } from './guest-cdp'
import { clippedPlacement, isNewerGeometry, resizedMetrics, shownPart, type DeviceMetrics } from './guest-geometry'
import { createCapture, type KeptImage } from './guest-capture'
import { createPress } from './guest-press'
import { createGuestControl } from './guest-control'
import type { GuestControl } from '../../ports/browser-host'
import { createInspector } from './guest-inspect'
import { createMarking, scrollOfPage } from './guest-marking'
import { settleNavigation, type BlockListeners } from './guest-navigation'

/** So lange wartet das Schließen auf `destroyed` (Spike 03: 1–2 ms). */
const DESTROY_LIMIT_MS = 2000
/** Qualität der Aufnahme beim Einfrieren (Spike 03: JPEG 85 statt PNG, 50 ms schneller). */
const JPEG_QUALITY = 85

type Answer<T> = T | Refused<BrowserReason>

export interface GuestOptions {
  tabId: TabId
  owner: BrowserOwner
  session: Session
  /** Die Generation, ab der der Gast zählt (ein ersetzter Gast setzt fort). */
  startEpoch: number
  windowOf(owner: BrowserOwner): Pick<BrowserWindow, 'contentView' | 'webContents'> | undefined
  emit(event: BrowserHostEvent): void
  /** Die WebContents endeten, ohne dass `close` lief. */
  onGone(): void
  /** Nach jedem Anhängen des Debuggers (erstes Laden, nach dem Lösen): Abfangregeln aus Ticket 11; das Laden wartet darauf. */
  onDebuggerAttached(contents: WebContents): Promise<void> | void
}

export interface Guest {
  /** Die Kennung der WebContents des Gastes. */
  readonly id: number
  readonly contents: WebContents
  epoch(): number
  geometry(): Geometry | undefined
  load(url: string): Promise<Answer<DocumentRef>>
  navigate(kind: 'back' | 'forward' | 'reload' | 'stop'): Promise<Answer<DocumentRef>>
  place(geometry: Geometry): void
  freeze(): Promise<Answer<FrozenView>>
  hide(frozenId: FrozenId): void
  thaw(): void
  hitTest(document: DocumentRef, point: CssPoint): Promise<Answer<NodeRef>>
  describe(node: NodeRef): Promise<Answer<ElementFacts>>
  outline(node: NodeRef): Promise<Answer<PageRect>>
  anchor(node: NodeRef): Promise<Answer<{ anchor: ElementAnchor; box: PageRect }>>
  candidates(document: DocumentRef): Promise<Answer<ElementCandidate[]>>
  pageFacts(document: DocumentRef, wanted: PageWanted): Promise<Answer<PageFacts>>
  capture(document: DocumentRef, clip: CssRect): Promise<Answer<CaptureBytes>>
  press(node: NodeRef, allowed?: () => boolean): Promise<Answer<true>>
  interact: GuestControl
  focusHost(): void
  /** Die Quellpolicy hielt eine Hauptrahmen-Navigation an: Die laufende endet als `blocked-origin`. */
  blockNavigation(): void
  /** Debugger lösen, abnehmen, schließen ohne `beforeunload`, auf `destroyed` warten. */
  close(): Promise<void>
}

const refused = <R extends BrowserReason>(reason: R): Refused<R> => ({ reason })

export function createGuest(options: GuestOptions): Guest {
  const { tabId, owner } = options
  const view = new WebContentsView({
    // `disableDialogs`: `alert` und Co. kommen nie nativ, auch nicht beim ersten Laden, bevor CDP sie
    // abfängt (S16). Unter macOS hielt ein früher nativer Dialog sonst die ganze App an.
    webPreferences: {
      session: options.session,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      disableDialogs: true
    }
  })
  const contents = view.webContents
  // Der Container schneidet die View auf den sichtbaren Teil der Fläche zu (`clippedPlacement`); er steht im Fenster.
  const box = new View()
  box.addChildView(view)
  const history = contents.navigationHistory
  const id = contents.id
  const gate = createCdpGate()
  let epoch = options.startEpoch
  let crashed = false
  let debuggerReady = false
  /** Die Abfangregeln des letzten Anhängens, solange sie noch gesetzt werden; ein Laden beginnt erst danach (S16). */
  let intercepting: Promise<void> | undefined
  let ended = false
  let closing: Promise<void> | undefined
  let placement: Geometry | undefined
  let placed = false
  let visible = true
  let frozen: FrozenId | undefined
  /** Das Bild des Einfrierens bis zum Auftauen, für Aufnahmen eingefroren (design-studio/14). */
  let kept: KeptImage | undefined
  let frozenCount = 0
  const blocks: BlockListeners = new Set()
  /**
   * Die Emulation, die der Gast hat (design-studio/12): `none` ohne, sonst ihre
   * Parameter als Text; `undefined`, wenn sie unbekannt ist (nach Absturz oder
   * abgewiesenem Aufruf), dann wird sie beim nächsten Mal gesetzt.
   */
  let emulated: string | undefined = 'none'
  let metrics: DeviceMetrics | undefined
  /** Die Breite aus `dev_resize` (agent-driven-interactions/62, 63): Sie hält, auch wenn das Fenster den Tab neu platziert. */
  let resized: ViewportSize | undefined
  /** Die Größe der View in DIP: ohne Emulation die Layoutgröße der Seite. */
  let viewSize: ViewportSize = { width: 0, height: 0 }
  /** Die Layoutgröße der Seite in CSS-Pixeln (der Gast hat keinen eigenen Zoom). */
  const pageViewport = (): ViewportSize =>
    metrics ? { width: metrics.width, height: metrics.height } : { width: viewSize.width, height: viewSize.height }

  const ref = (): DocumentRef => ({ tabId, documentEpoch: epoch })

  function emitDocument(url: string): void {
    // Ein Titel oder Sprung in der Seite nach einem Absturz ist kein neues Dokument.
    if (crashed) return
    options.emit({
      kind: 'document',
      document: ref(),
      url,
      title: contents.getTitle(),
      canGoBack: history.canGoBack(),
      canGoForward: history.canGoForward()
    })
  }

  /** S16: ab dem ersten Laden; ein zweites Anhängen scheitert, dann fehlt CDP. */
  function attachDebugger(): void {
    if (contents.debugger.isAttached()) {
      debuggerReady = true
      return
    }
    try {
      contents.debugger.attach('1.3')
      debuggerReady = true
    } catch {
      debuggerReady = false
      options.emit({ kind: 'debugger-detached', tabId })
      return
    }
    // Ein neuer Debugger hat keine Emulation: Das Lösen hebt sie auf.
    emulated = 'none'
    const pending = options.onDebuggerAttached(contents)
    emulate()
    if (!pending) return
    // Mit Zeitgrenze; Absturz und Schließen beenden das Warten, ein Laden hängt nie daran.
    const setting: Promise<void> = gate
      .run(() => pending.then(() => ({})), CDP_LIMIT_MS)
      .then(() => {
        if (intercepting === setting) intercepting = undefined
      })
    intercepting = setting
  }

  /**
   * Bringt die Emulation des Gastes auf `metrics` (Weg und Begründung:
   * `placementOf` in `guest-geometry.ts`). Nicht nach einem Absturz (der Aufruf
   * hinge) und nicht ohne Debugger; beides setzt sie danach neu.
   */
  function emulate(): void {
    const wanted = metrics ? JSON.stringify(metrics) : 'none'
    if (ended || crashed || !debuggerReady || emulated === wanted) return
    emulated = wanted
    const [method, params] = metrics
      ? (['Emulation.setDeviceMetricsOverride', metrics] as const)
      : (['Emulation.clearDeviceMetricsOverride', {}] as const)
    void gate
      .run(() => contents.debugger.sendCommand(method, params) as Promise<object>, CDP_LIMIT_MS)
      .then((answer) => {
        if (isRefused(answer) && emulated === wanted) emulated = undefined
      })
  }

  function focusHost(): void {
    options.windowOf(owner)?.webContents.focus()
  }

  contents.debugger.on('detach', () => {
    if (ended) return
    debuggerReady = false
    gate.abort('capability-unavailable')
    options.emit({ kind: 'debugger-detached', tabId })
  })
  contents.on('did-navigate', (_event, url) => {
    epoch += 1
    crashed = false
    emitDocument(url)
    emulate()
  })
  contents.on('did-navigate-in-page', (_event, url, isMainFrame) => {
    if (isMainFrame) emitDocument(url)
  })
  contents.on('page-title-updated', () => emitDocument(contents.getURL()))
  contents.on('did-start-loading', () => options.emit({ kind: 'loading', tabId, loading: true }))
  contents.on('did-stop-loading', () => options.emit({ kind: 'loading', tabId, loading: false }))
  // Nach einem Absturz bleibt der Debugger „angehängt“, Befehle hängen aber (Spike 03).
  contents.on('render-process-gone', () => {
    crashed = true
    epoch += 1
    frozen = undefined
    emulated = undefined
    gate.abort('crashed')
    options.emit({ kind: 'crashed', tabId })
  })
  // Esc im Gast landet sonst nur im Gast (Spike 03, Fokus).
  contents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || input.key !== 'Escape') return
    event.preventDefault()
    focusHost()
    options.emit({ kind: 'escape', tabId })
  })
  contents.on('destroyed', () => {
    unplace()
    if (ended) return
    ended = true
    gate.abort('gone')
    options.onGone()
  })
  attachDebugger()

  const settle = (start: () => void) => settleNavigation(contents, ref, blocks, start)

  /** Nimmt den Container aus dem Fenster, auch wenn der Gast von selbst endet: Kein leerer Container bleibt stehen. */
  function unplace(): void {
    try {
      const window = options.windowOf(owner)
      if (placed && window) window.contentView.removeChildView(box)
    } catch {
      // Das Fenster endet gerade: Der Gast wird trotzdem geschlossen.
    }
    placed = false
  }

  function apply(): void {
    const window = options.windowOf(owner)
    if (!window || !placement) return
    if (!('rect' in placement)) {
      if (placed) window.contentView.removeChildView(box)
      placed = false
      return
    }
    const { rect, layout, clip } = placement
    const placing = clippedPlacement(rect, window.webContents.getZoomFactor(), layout, clip)
    box.setBounds(placing.frame)
    view.setBounds(placing.inner)
    viewSize = { width: placing.inner.width, height: placing.inner.height }
    metrics = resized ? resizedMetrics(resized, viewSize) : placing.metrics
    emulate()
    if (!placed) window.contentView.addChildView(box)
    placed = true
  }

  /** Ob eine Abfrage an den Gast gehen darf; ein abgenommener (inaktiver) Tab bekommt keine. */
  function queryable(document: DocumentRef): Refused<BrowserReason> | undefined {
    if (ended) return refused('gone')
    if (crashed) return refused('crashed')
    if (document.documentEpoch !== epoch) return refused('stale-document')
    if (!debuggerReady) return refused('capability-unavailable')
    if (!placed) return refused('hidden')
    return undefined
  }

  async function command<T extends object>(
    document: DocumentRef,
    method: string,
    params: object,
    limitMs = CDP_LIMIT_MS
  ): Promise<Answer<T>> {
    const blocked = queryable(document)
    if (blocked) return blocked
    const answer = await gate.run(() => contents.debugger.sendCommand(method, params) as Promise<T>, limitMs)
    if (isRefused(answer)) return answer
    return document.documentEpoch === epoch ? answer : refused('stale-document')
  }

  const inspector = createInspector(command)

  const marking = createMarking({
    command,
    computedStyle: (node) => inspector.computedStyle(node),
    url: () => contents.getURL(),
    viewport: pageViewport
  })

  /** Der Rollweg der Seite für die Marker der Rückmeldungen; ohne Debugger oder bei einer Ablehnung keiner. */
  async function scrollNow(document: DocumentRef): Promise<{ x: number; y: number } | undefined> {
    if (!debuggerReady) return undefined
    const scrolled = await scrollOfPage(command, document)
    return isRefused(scrolled) ? undefined : scrolled
  }

  return {
    id,
    contents,
    epoch: () => epoch,
    geometry: () => placement,
    async load(url) {
      if (ended) return refused('gone')
      if (!debuggerReady) attachDebugger()
      if (intercepting) await intercepting
      if (ended) return refused('gone')
      return settle(() => void contents.loadURL(url).catch(() => undefined))
    },
    navigate(kind) {
      if (ended) return Promise.resolve(refused('gone'))
      switch (kind) {
        case 'stop':
          contents.stop()
          return Promise.resolve(ref())
        case 'reload':
          // Nach einem Absturz oder gelösten Debugger: wieder anhängen.
          if (!debuggerReady) attachDebugger()
          return intercepting
            ? intercepting.then(() => settle(() => contents.reload()))
            : settle(() => contents.reload())
        case 'back':
          return history.canGoBack() ? settle(() => history.goBack()) : Promise.resolve(refused('failed'))
        case 'forward':
          return history.canGoForward() ? settle(() => history.goForward()) : Promise.resolve(refused('failed'))
      }
    },
    place(geometry) {
      if (ended || !isNewerGeometry(placement, geometry)) return
      placement = geometry
      apply()
    },
    async freeze() {
      if (ended) return refused('gone')
      if (crashed) return refused('crashed')
      if (frozen) return refused('busy')
      if (!placed) return refused('hidden')
      const document = ref()
      // Mit dem Bild der Rollweg: Die Marker der Rückmeldungen liegen in Dokumentkoordinaten
      // (design-studio/15). Gleichzeitig mit der Aufnahme; ein hängender Debugger hält das Einfrieren
      // höchstens bis zu seiner Frist (2 s) auf.
      const [scrolled, captured] = await Promise.all([
        scrollNow(document),
        gate.run(() => contents.capturePage(), CAPTURE_LIMIT_MS)
      ])
      if (isRefused(captured)) return captured
      if (ended) return refused('gone')
      const part = shownPart(captured.getSize(), metrics, viewSize)
      const image = part ? captured.crop(part) : captured
      frozen = `f${++frozenCount}`
      kept = { image, documentEpoch: document.documentEpoch, viewport: pageViewport() }
      return {
        frozenId: frozen,
        document,
        size: image.getSize(),
        viewport: pageViewport(),
        jpeg: new Uint8Array(image.toJPEG(JPEG_QUALITY)),
        scroll: scrolled
      }
    },
    hide(frozenId) {
      if (ended || frozen !== frozenId) return
      view.setVisible(false)
      visible = false
      // Eine verborgene View mit Fokus ließe weder Gast noch App den Fokus (Spike 03).
      focusHost()
    },
    thaw() {
      frozen = undefined
      kept = undefined
      if (ended || visible) return
      view.setVisible(true)
      visible = true
    },
    hitTest: marking.hitTest,
    outline: marking.outline,
    anchor: marking.anchor,
    candidates: marking.candidates,
    pageFacts: marking.pageFacts,
    describe: (node) => inspector.describe(node),
    capture: createCapture({
      queryable,
      command,
      visible: () => visible,
      kept: () => kept,
      viewport: pageViewport
    }),
    press: createPress(command, () => visible && !frozen),
    interact: createGuestControl(
      command,
      () => viewSize,
      () => visible && !frozen,
      (next) => {
        metrics = next
        resized = { width: next.width, height: next.height }
        emulated = JSON.stringify(next)
      }
    ),
    focusHost,
    blockNavigation() {
      for (const blocked of [...blocks]) blocked()
    },
    close() {
      closing ??= teardown()
      return closing
    }
  }

  async function teardown(): Promise<void> {
    const wasEnded = ended
    ended = true
    gate.abort('gone')
    if (wasEnded || contents.isDestroyed()) return
    try {
      if (contents.debugger.isAttached()) contents.debugger.detach()
    } catch {
      // Schon gelöst: weiter mit dem Abbau.
    }
    unplace()
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, DESTROY_LIMIT_MS)
      contents.once('destroyed', () => {
        clearTimeout(timer)
        resolve()
      })
      contents.close()
    })
  }
}
