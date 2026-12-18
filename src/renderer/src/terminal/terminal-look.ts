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
  // Unter Linux folgt auf die mitgelieferte Schrift DejaVu Sans Mono.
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
 * eine Regel in `App.vue` an (testing/27).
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
  /** Nur die Vorschau skaliert. Die gemessene PTY-Größe bleibt unverändert. */
  previewScale: number
  /** Eine mitgelieferte Schrift, die vor dem ersten Zeichnen geladen sein muss. */
  font?: { family: string; source: string }
}

/**
 * Alle Terminals zeichnen im DOM, damit das Kontextlimit von Chromium bei
 * vielen Kacheln keinen Wechsel der Zellbreite auslöst (ADR 0003). Die mitgelieferte Schrift hält die Zeichenbreite
 * unabhängig von den installierten Schriften (ADR 0004).
 */
export function terminalDrawingFor(host: Pick<HostInfo, 'id'>): TerminalDrawing {
  // 80 Menlo-Zellen mit je knapp 7,83 px müssen in 394 px einer 428-px-Kachel passen.
  if (host.id === 'darwin') return { previewScale: 0.625 }
  return { previewScale: 0.64, font: { family: 'Cascadia Mono', source: cascadiaMono } }
}
