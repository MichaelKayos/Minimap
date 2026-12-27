/**
 * Electron für die Tests des View-Adapters (design-studio/10), nachgebaut: WebContents
 * mit Debugger und Verlauf, Views und Partitionen; dazu ein Host mit Fenster.
 */
import { EventEmitter } from 'node:events'
import { expect, vi } from 'vitest'
import type { BrowserHostEvent } from '@src/shared/browser'

/** WebContents eines Gastes, nachgebaut: Ereignisse wie Electron, Aufrufe als `vi.fn()`. */
export class FakeContents extends EventEmitter {
  static next = 100
  readonly id = FakeContents.next++
  destroyed = false
  url = ''
  readonly order: string[] = []
  readonly debugger = Object.assign(new EventEmitter(), {
    attached: false,
    attach: vi.fn((_version: string) => {
      if (this.debugger.attached) throw new Error('Debugger is already attached to the target')
      this.debugger.attached = true
      this.order.push('attach')
    }),
    detach: vi.fn(() => {
      this.debugger.attached = false
      this.order.push('detach')
    }),
    isAttached: () => this.debugger.attached,
    sendCommand: vi.fn(async (_method: string, _params?: object): Promise<object> => ({}))
  })
  readonly navigationHistory = {
    back: false,
    forward: false,
    canGoBack: () => this.navigationHistory.back,
    canGoForward: () => this.navigationHistory.forward,
    goBack: vi.fn(),
    goForward: vi.fn()
  }
  readonly loadURL = vi.fn(async (url: string) => {
    this.order.push(`load ${url}`)
  })
  readonly reload = vi.fn()
  readonly stop = vi.fn()
  readonly capturePage = vi.fn(async () => ({
    getSize: () => ({ width: 2000, height: 1400 }),
    toJPEG: (quality: number) => Buffer.from([0xff, 0xd8, quality]),
    /** Ein Ausschnitt: PNG mit seinem Rechteck als Bytes, damit Tests ihn sehen. */
    crop: (rect: { x: number; y: number; width: number; height: number }) => ({
      getSize: () => ({ width: rect.width, height: rect.height }),
      toPNG: () => Buffer.from([0x89, rect.x, rect.y, rect.width, rect.height])
    })
  }))
  readonly close = vi.fn((..._args: unknown[]) => {
    this.order.push('close')
    this.destroyed = true
    this.emit('destroyed')
  })
  getTitle = () => 'Kunden'
  getURL = () => this.url
  isDestroyed = () => this.destroyed
  /** Ein neues Dokument im Hauptrahmen. */
  navigateTo(url: string): void {
    this.url = url
    this.emit('did-navigate', {}, url)
  }
}

export class FakeView {
  readonly webContents = new FakeContents()
  readonly setBounds = vi.fn()
  readonly setVisible = vi.fn()
  readonly options: { webPreferences: Record<string, unknown> }
  constructor(options: { webPreferences: Record<string, unknown> }) {
    this.options = options
    electron.views.push(this)
  }
}

/** Der Container um die View eines Gastes: schneidet sie auf den sichtbaren Teil zu. */
export class FakeBox {
  readonly setBounds = vi.fn()
  readonly children: FakeView[] = []
  readonly addChildView = vi.fn((child: FakeView) => this.children.push(child))
  constructor() {
    electron.boxes.push(this)
  }
}

/** Der Container, in dem eine View steht. */
export const boxOf = (view: FakeView): FakeBox => electron.boxes.find((box) => box.children.includes(view))!

type Factory = (typeof import('@src/main/adapters/electron/browser-host'))['electronBrowserHost']

/** Was die nachgebaute Electron-Welt angelegt hat; `beforeEach` leert es. */
export const electron = {
  views: [] as FakeView[],
  boxes: [] as FakeBox[],
  sessions: new Map<string, { clearStorageData: ReturnType<typeof vi.fn>; name: string }>()
}

/** Das Modul `electron` für `vi.mock`: Views, Partitionen und sonst nichts. */
export const electronModule = {
  View: FakeBox,
  WebContentsView: class {
    constructor(options: { webPreferences: Record<string, unknown> }) {
      return new FakeView(options)
    }
  },
  session: {
    fromPartition(name: string) {
      let found = electron.sessions.get(name)
      if (!found) {
        found = { name, clearStorageData: vi.fn(async () => undefined) }
        electron.sessions.set(name, found)
      }
      return found
    }
  },
  BrowserWindow: { getAllWindows: () => [] }
}

export const owner = { pageId: 1 }
export const dev = { kind: 'url', origin: 'http://localhost:5173', route: '/' } as const

/** Ein Host über dem nachgebauten Electron, mit einem Fenster und einer Policy zum Mitlesen. */
export function setup(electronBrowserHost: Factory, consoleLine?: (tabId: string, line: string) => void) {
  const order: string[] = []
  const window = {
    contentView: {
      addChildView: vi.fn(() => order.push('add')),
      removeChildView: vi.fn(() => order.push('remove'))
    },
    webContents: { getZoomFactor: vi.fn(() => 1.25), focus: vi.fn() }
  }
  let windowState: 'open' | 'closed' | 'dying' = 'open'
  const policy = {
    partitionOf: (_owner: unknown, address: typeof dev) => `studio:1:${address.origin}`,
    urlOf: (_owner: unknown, address: typeof dev | { kind: 'file' }) =>
      address.kind === 'file' ? { reason: 'invalid-address' as const } : `${address.origin}${address.route}`,
    prepareSession: vi.fn(async (): Promise<{ reason: 'capability-unavailable' } | undefined> => undefined),
    prepareGuest: vi.fn(),
    debuggerAttached: vi.fn()
  }
  const host = electronBrowserHost({
    ...(consoleLine ? { consoleLine } : {}),
    log: { error: vi.fn() },
    policy: policy as never,
    windowOf: () => {
      // Ein Fenster, das gerade endet, wirft beim Zugriff (Electron: „Object has been destroyed“).
      if (windowState === 'dying') throw new Error('Object has been destroyed')
      return windowState === 'open' ? (window as never) : undefined
    }
  })
  const events: BrowserHostEvent[] = []
  host.on((event) => events.push(event))
  const view = (index = -1) => electron.views.at(index)!
  /** Öffnet einen Tab und lässt seinen Gast das erste Dokument zeigen. */
  async function open(tabId = 't1', address: typeof dev = dev) {
    const opened = host.open(owner, { tabId, slot: 0, address })
    await vi.waitFor(() => expect(view().webContents.loadURL).toHaveBeenCalled())
    view().webContents.navigateTo(`${address.origin}${address.route}`)
    return opened
  }
  const closeWindow = (state: 'closed' | 'dying' = 'closed') => (windowState = state)
  return { host, window, policy, events, view, open, order, closeWindow }
}

export const shown = (generation: number) => ({ generation, rect: { x: 10.2, y: 20, width: 100, height: 50.5 } })
