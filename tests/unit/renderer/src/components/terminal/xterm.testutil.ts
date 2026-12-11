/**
 * Ein Ersatz für das Terminal von xterm.js in den Tests von `ShellTerminal.vue`:
 * happy-dom zeichnet nicht, das Fake merkt sich, was geschieht. Einbinden mit
 * `vi.mock('@xterm/xterm', async () => ({ Terminal: (await import('./xterm.testutil')).FakeTerminal }))`.
 */

/** Alle Terminals, die seit dem letzten Leeren entstanden, in der Reihenfolge ihres Entstehens. */
export const xterm = { instances: [] as FakeTerminal[] }

export class FakeTerminal {
  cols = 80
  rows = 24
  options: { cursorBlink?: boolean } = {}
  written: string[] = []
  opened = false
  disposed = false
  focused = false
  private onDataListener: ((data: string) => void) | undefined
  private onResizeListener: ((size: { cols: number; rows: number }) => void) | undefined
  constructor() {
    xterm.instances.push(this)
  }
  loadAddon(): void {}
  element: HTMLElement | undefined
  open(element: HTMLElement): void {
    this.opened = true
    this.element = element
  }
  /** Was xterm noch zeichnet; `drawn()` ruft die Rückrufe wie nach dem Zeichnen. */
  drawing: (() => void)[] = []
  write(data: string, done?: () => void): void {
    this.written.push(data)
    if (done) this.drawing.push(done)
  }
  drawn(): void {
    this.drawing.splice(0).forEach((done) => done())
  }
  focus(): void {
    this.focused = true
  }
  blur(): void {
    this.focused = false
  }
  selection = ''
  pasted: string[] = []
  keyHandler: ((event: KeyboardEvent) => boolean) | undefined
  attachCustomKeyEventHandler(handler: (event: KeyboardEvent) => boolean): void {
    this.keyHandler = handler
  }
  hasSelection(): boolean {
    return this.selection !== ''
  }
  getSelection(): string {
    return this.selection
  }
  clearSelection(): void {
    this.selection = ''
  }
  paste(text: string): void {
    this.pasted.push(text)
  }
  dispose(): void {
    this.disposed = true
  }
  onData(listener: (data: string) => void) {
    this.onDataListener = listener
    return { dispose: () => (this.onDataListener = undefined) }
  }
  onResize(listener: (size: { cols: number; rows: number }) => void) {
    this.onResizeListener = listener
    return { dispose: () => (this.onResizeListener = undefined) }
  }
  type(data: string): void {
    this.onDataListener?.(data)
  }
  private onTitleListener: ((title: string) => void) | undefined
  onTitleChange(listener: (title: string) => void) {
    this.onTitleListener = listener
    return { dispose: () => (this.onTitleListener = undefined) }
  }
  /** Wie eine Titel-Sequenz (OSC 0/2) der Shell. */
  setTitle(title: string): void {
    this.onTitleListener?.(title)
  }
  resize(cols: number, rows: number): void {
    this.onResizeListener?.({ cols, rows })
  }
}
