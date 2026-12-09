import type { ITerminalOptions } from '@xterm/xterm'
import type { HostInfo } from '../../shared/host'
import cascadiaMono from './assets/fonts/CascadiaMono.woff2?url'

/**
 * Die Farben der Terminals, abgestimmt auf die der App (`App.vue`). Alle stehen
 * hier, damit nichts von den Vorgaben von xterm.js abhängt.
 */
const theme = {
  // Wie `--base` in App.vue: Das Terminal geht ohne Kante in die Fläche drumherum über.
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

/** Wie das System Bewegung will. Ohne Fenster (Tests) wie ohne Wunsch. */
function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * So sehen alle Terminals der App aus. Die Zeichenbreite der Schrift bestimmt
 * die Spaltenzahl: Menlo gibt es unter Windows nicht. Die Schreibmarke blinkt
 * gleichmäßig (terminal/26), außer das System will weniger Bewegung.
 */
export function terminalLookFor(host: HostInfo, reducedMotion = prefersReducedMotion()): TerminalLook {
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

/** Was `blinkFollowsMotion` von `matchMedia('(prefers-reduced-motion: reduce)')` braucht. */
interface MotionQuery {
  readonly matches: boolean
  addEventListener(type: 'change', listener: (event: { matches: boolean }) => void): void
  removeEventListener(type: 'change', listener: (event: { matches: boolean }) => void): void
}

/**
 * `cursorBlink` liest xterm.js nur beim Anlegen. Ändert sich der Wunsch nach
 * weniger Bewegung, während das Terminal offen ist, zieht dies die Option nach
 * (terminal/27). Gibt zurück, was das Zuhören beendet. Ohne Fenster (Tests) nichts.
 */
export function blinkFollowsMotion(
  terminal: { options: { cursorBlink?: boolean } },
  query: MotionQuery | undefined = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined
): () => void {
  if (!query) return () => {}
  const follow = ({ matches }: { matches: boolean }): void => {
    if (terminal.options.cursorBlink !== !matches) terminal.options.cursorBlink = !matches
  }
  follow(query)
  query.addEventListener('change', follow)
  return () => query.removeEventListener('change', follow)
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
