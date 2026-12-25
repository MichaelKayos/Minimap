import { beforeEach, vi } from 'vitest'
import type { ILinkProvider, ITerminalOptions } from '@xterm/xterm'

/**
 * xterm.js zeichnet in happy-dom nicht; das Fake merkt sich, was ins Terminal
 * geschrieben wird, seine Optionen und die Link-Anbieter. `lines` ist der
 * Puffer, eine Zelle je Zeichen. Vor der Komponente importieren, damit die
 * Ersatzmodule beim Laden der Komponente bereitstehen.
 */
export const xterm = {
  instances: [] as {
    written: string[]
    init: ITerminalOptions
    linkProviders: ILinkProvider[]
    lines: string[]
    /** Die Schreibmarke, ab 0. */
    cursor: { x: number; y: number }
    pasted: string[]
    focus: ReturnType<typeof vi.fn>
    keyHandler?: (event: KeyboardEvent) => boolean
    element: HTMLElement | undefined
    /** Die Markierung; leer heißt: nichts markiert. */
    selection: string
  }[]
}

vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    cols = 80
    rows = 24
    options: { cursorBlink?: boolean } = {}
    written: string[] = []
    linkProviders: ILinkProvider[] = []
    lines: string[] = []
    cursor = { x: 0, y: 0 }
    pasted: string[] = []
    focus = vi.fn()
    element: HTMLElement | undefined
    keyHandler?: (event: KeyboardEvent) => boolean
    get buffer() {
      const lines = this.lines
      const lineOf = (text: string) => ({
        isWrapped: false,
        length: text.length,
        getCell: (x: number) => ({ getChars: () => text[x] ?? '', getWidth: () => 1, isDim: () => 0 }),
        translateToString: (_trim?: boolean, start = 0, end?: number) => text.slice(start, end)
      })
      return {
        active: {
          length: lines.length,
          baseY: 0,
          cursorX: this.cursor.x,
          cursorY: this.cursor.y,
          getLine: (y: number) => (lines[y] === undefined ? undefined : lineOf(lines[y]))
        }
      }
    }
    readonly init: ITerminalOptions
    constructor(init: ITerminalOptions) {
      this.init = init
      xterm.instances.push(this)
    }
    registerLinkProvider(provider: ILinkProvider) {
      this.linkProviders.push(provider)
      return { dispose: (): void => void this.linkProviders.splice(this.linkProviders.indexOf(provider), 1) }
    }
    loadAddon(): void {}
    open(element: HTMLElement): void {
      this.element = element
    }
    write(data: string, done?: () => void): void {
      if (data) this.written.push(data)
      done?.()
    }
    blur(): void {}
    dispose(): void {}
    paste(text: string): void {
      this.pasted.push(text)
    }
    selection = ''
    hasSelection(): boolean {
      return this.selection !== ''
    }
    getSelection(): string {
      return this.selection
    }
    clearSelection(): void {
      this.selection = ''
    }
    attachCustomKeyEventHandler(handler: (event: KeyboardEvent) => boolean): void {
      this.keyHandler = handler
    }
    onData() {
      return { dispose(): void {} }
    }
    onResize() {
      return { dispose(): void {} }
    }
  }
}))
vi.mock('@xterm/addon-fit', () => ({
  FitAddon: class {
    readonly fit = (): void => undefined
  }
}))
vi.mock('@xterm/addon-web-links', () => ({ WebLinksAddon: class {} }))
vi.mock('@xterm/xterm/css/xterm.css', () => ({}))
vi.mock('@src/renderer/src/composables/use-terminal-font', () => ({
  loadTerminalFont: () => Promise.resolve()
}))

beforeEach(() => {
  xterm.instances.length = 0
  // happy-dom kennt `document.fonts` nicht; das Terminal wartet darauf vor dem Anhängen.
  Object.defineProperty(document, 'fonts', { value: { ready: Promise.resolve() }, configurable: true })
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => setTimeout(run, 0))
})
