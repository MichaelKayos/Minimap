import type { ITerminalOptions } from '@xterm/xterm'
import type { HostInfo } from '../../../shared/host'
import cascadiaMono from '../assets/fonts/CascadiaMono.woff2?url'

/**
 * Die Farben der Terminals, abgestimmt auf die der App (`styles/tokens.css`). Alle stehen
 * hier, damit nichts von den Vorgaben von xterm.js abhängt.
 */
const theme = {
  // Wie `--base` in styles/tokens.css: Das Terminal geht ohne Kante in die Fläche drumherum über.
  background: '#111419',
  foreground: '#ebeff5',
  cursor: '#ebeff5',
  cursorAccent: '#111419',
  selectionBackground: '#3a4f72',
  black: '#2b333e',
  red: '#f0868a',
  green: '#5fbf91',
  yellow: '#e0a95c',
  blue: '#7d9ff0',
  magenta: '#c79bf0',
  cyan: '#6cc4d0',
  white: '#a4afbf',
  brightBlack: '#7e899a',
  brightRed: '#ffa9ac',
  brightGreen: '#83d6af',
  brightYellow: '#f0bf78',
  brightBlue: '#a2bfff',
  brightMagenta: '#dcbcff',
  brightCyan: '#96dbe4',
  brightWhite: '#ffffff'
} satisfies ITerminalOptions['theme']

type TerminalLook = Required<Pick<ITerminalOptions, 'fontFamily' | 'fontSize' | 'cursorBlink'>> &
  Pick<ITerminalOptions, 'windowsPty'> & { theme: typeof theme }

/** Der Wunsch nach weniger Bewegung, ohne Fenster (Tests) keiner. */
const motion = (): MediaQueryList | undefined =>
  typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined

/**
 * So sehen alle Terminals der App aus. Die Zeichenbreite der Schrift bestimmt
 * die Spaltenzahl: Menlo gibt es unter Windows nicht. Die Schreibmarke blinkt
 * gleichmäßig (terminal/26), außer das System will weniger Bewegung.
 */
export function terminalLookFor(host: HostInfo, reducedMotion = !!motion()?.matches): TerminalLook {
  const base = { fontSize: 13, cursorBlink: !reducedMotion, theme }
  if (host.id === 'darwin') return { ...base, fontFamily: 'Menlo, monospace' }
  // Linux: Menlo gibt es nicht, die mitgelieferte Schrift schon (`terminalDrawingFor`).
  if (host.id === 'linux') return { ...base, fontFamily: '"Cascadia Mono", "DejaVu Sans Mono", monospace' }
  return {
    ...base,
    fontFamily: '"Cascadia Mono", Consolas, monospace',
    // Ohne diese Angabe rechnet xterm.js Umbruch und Größe wie für eine Unix-PTY.
    windowsPty: {
      backend: 'conpty',
      ...(host.windowsBuild === undefined ? {} : { buildNumber: host.windowsBuild })
    }
  }
}

/**
 * Zieht `cursorBlink` nach, das xterm.js nur beim Anlegen liest (terminal/27). Gibt das Abmelden zurück.
 * Das Ereignis kommt erst mit dem nächsten Bild; die Schreibmarke des DOM-Zeichners hält bis dahin
 * eine Regel in `App.vue` an (technik/159).
 */
export function blinkFollowsMotion(terminal: { options: ITerminalOptions }, query = motion()): () => void {
  const follow = ({ matches }: { matches: boolean }): void => {
    terminal.options.cursorBlink = !matches
  }
  if (query) follow(query)
  query?.addEventListener('change', follow)
  return () => query?.removeEventListener('change', follow)
}

export interface TerminalDrawing {
  /**
   * Mit WebGL zeichnen. WebGL rundet die Zelle auf ganze Bildpunkte, das DOM
   * nicht: Wechselt ein Terminal den Zeichner, ändert sich seine Spaltenzahl.
   */
  webgl: boolean
  /** Eine mitgelieferte Schrift, die vor dem ersten Zeichnen geladen sein muss. */
  font?: { family: string; source: string }
}

/**
 * Unter Windows ohne WebGL: Chromium erlaubt 16 Kontexte je Fenster, eine
 * Kachel, die ihren verliert, zeichnete danach mit anderer Spaltenzahl
 * (ADR 0003). Die Schrift kommt mit, damit die Spaltenzahl nicht davon abhängt,
 * ob Windows Terminal installiert ist (ADR 0004).
 */
export function terminalDrawingFor(host: Pick<HostInfo, 'id'>): TerminalDrawing {
  if (host.id === 'darwin') return { webgl: true }
  // Linux: mit WebGL wie macOS, aber mit der mitgelieferten Schrift, damit die
  // Spaltenzahl nicht von den installierten Schriften abhängt.
  if (host.id === 'linux') return { webgl: true, font: { family: 'Cascadia Mono', source: cascadiaMono } }
  return { webgl: false, font: { family: 'Cascadia Mono', source: cascadiaMono } }
}
