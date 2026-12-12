import { FitAddon } from '@xterm/addon-fit'
import { WebglAddon } from '@xterm/addon-webgl'
import { Terminal, type ITerminalAddon, type ITerminalOptions } from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import { nextTick, onUnmounted, type Ref } from 'vue'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { keyInputOf, type TerminalAction, type TerminalKeys } from '../terminal/terminal-keys'
import { blinkFollowsMotion, terminalDrawingFor, terminalLookFor } from '../terminal/terminal-look'
import { loadTerminalFont } from './use-terminal-font'

export interface XtermSetup {
  /** Was zum Aussehen der App (`terminalLookFor`) hinzukommt, etwa Links und Maus. */
  options?: ITerminalOptions
  /** Weitere Addons; sie kommen vor dem Öffnen dazu. */
  addons?: () => ITerminalAddon[]
  /** Was geschieht, wenn sich die Größe von `host` ändert. Ohne Angabe: gleich `fit`. */
  resized?: () => void
}

export interface Xterm {
  readonly terminal: Terminal
  /**
   * Lädt die Schrift, öffnet das Terminal in `host` und folgt dessen Größe
   * (`resized`). Die erste Größe rechnet der Aufrufer mit `fit`, nach der Wahl
   * des Zeichners. `false`: Inzwischen ist die Komponente weg oder ohne `host`.
   */
  open: () => Promise<boolean>
  /**
   * Das Live-Terminal einer Session oder Shell, aus `onMounted`: erst nach dem
   * Umzug an sein Ziel (`nextTick`) öffnen, dann WebGL, Größe und Tastatur
   * (`activate`). Das Ergebnis ist `host`; `undefined` wie bei `open`.
   */
  openLive: (activate: () => void) => Promise<HTMLElement | undefined>
  /** Passt die Zeichenzahl an. Ohne Größe gäbe es nichts zu rechnen. */
  fit: () => void
  /** Zeichnet mit WebGL, wo das System es vorsieht und solange der Browser den Kontext lässt. */
  useWebgl: () => void
  /**
   * Eigene Tasten und der Rechtsklick unter Windows und Linux (`terminal-keys.ts`),
   * nach `open`: Was sie auslösen, tut `perform`; den Rechtsklick nur, solange
   * `menuAllowed` es sagt. Sie gelten, bis die Komponente geht.
   */
  bindKeys: (keys: TerminalKeys, perform: (action: TerminalAction) => void, menuAllowed: () => boolean) => void
}

/**
 * Aufbau, Größe, Addons, Kontextverlust und Abbau von xterm.js, für das
 * Terminal einer Session und das Start-Terminal (terminal/50). Was nur für
 * Claude Code gilt (Bild beruhigt, Schritte, Vortippen), bleibt beim Aufrufer.
 * Mit der Komponente endet das Terminal.
 */
export function useXterm(host: Readonly<Ref<HTMLElement | null | undefined>>, setup: XtermSetup = {}): Xterm {
  const terminal = new Terminal({ ...terminalLookFor(api.host), ...setup.options })
  const fitAddon = new FitAddon()
  /** Mit WebGL oder im DOM, und mit welcher Schrift (`terminal-look.ts`). */
  const drawing = terminalDrawingFor(api.host)
  const cleanups: (() => void)[] = [blinkFollowsMotion(terminal)]
  let webgl: WebglAddon | undefined
  let disposed = false

  function fit(): void {
    if (!host.value?.clientWidth || !host.value.clientHeight) return
    // Für die E2E: wie oft ein Terminal neu rechnet.
    if (__MINIMAP_E2E__)
      Object.assign(host.value, { minimapFits: ((host.value as { minimapFits?: number }).minimapFits ?? 0) + 1 })
    fitAddon.fit()
  }

  // Wo WebGL zeichnet, auch in der Kachel, soweit der Browser es zulässt: Ohne
  // ist ein Zeichen etwas breiter, und das Terminal bekäme eine andere
  // Spaltenzahl. Unter Windows zeichnen alle im DOM (ADR 0003).
  function useWebgl(): void {
    if (webgl || !drawing.webgl) return
    try {
      const addon = new WebglAddon()
      // Der Browser erlaubt nur eine begrenzte Zahl an Kontexten und entzieht
      // dann alte. Bis zum nächsten Vollbild zeichnet xterm.js ohne WebGL.
      addon.onContextLoss(() => {
        addon.dispose()
        webgl = undefined
      })
      terminal.loadAddon(addon)
      webgl = addon
    } catch (error) {
      reportError('Terminal ohne WebGL', error)
    }
  }

  async function open(): Promise<boolean> {
    // Die Zeichenbreite misst xterm.js beim Öffnen.
    await loadTerminalFont(drawing.font)
    const element = host.value
    if (disposed || !element) return false
    terminal.loadAddon(fitAddon)
    for (const addon of setup.addons?.() ?? []) terminal.loadAddon(addon)
    terminal.open(element)
    const observer = new ResizeObserver(setup.resized ?? fit)
    observer.observe(element)
    cleanups.push(() => observer.disconnect())
    return true
  }

  async function openLive(activate: () => void): Promise<HTMLElement | undefined> {
    // Erst danach ist das Terminal an seinem Ziel.
    await nextTick()
    if (!(await open()) || disposed) return undefined
    const element = host.value
    if (!element) return undefined
    if (__MINIMAP_E2E__) Object.assign(element, { minimapTerminal: terminal })
    useWebgl()
    fit()
    activate()
    return element
  }

  function bindKeys(keys: TerminalKeys, perform: (action: TerminalAction) => void, menuAllowed: () => boolean): void {
    const element = host.value
    if (!element) return
    terminal.attachCustomKeyEventHandler((event) => {
      const action = keys.keyActionOf(keyInputOf(event), terminal.hasSelection())
      if (action.kind === 'pass') return true
      // Ohne `preventDefault`: Das Menü bekommt die Taste noch.
      if (action.kind === 'menu') return false
      // Sonst fügte auch der Browser ein, und das Menü bekäme die Taste.
      event.preventDefault()
      perform(action)
      return false
    })
    const contextMenu = (event: MouseEvent): void => {
      if (!menuAllowed()) return
      event.preventDefault()
      perform(keys.mouseActionOf(terminal.hasSelection()))
    }
    element.addEventListener('contextmenu', contextMenu)
    cleanups.push(() => element.removeEventListener('contextmenu', contextMenu))
  }

  onUnmounted(() => {
    disposed = true
    for (const cleanup of cleanups) cleanup()
    terminal.dispose()
  })

  return { terminal, open, openLive, fit, useWebgl, bindKeys }
}
