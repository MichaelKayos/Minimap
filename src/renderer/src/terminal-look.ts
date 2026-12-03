import type { ITerminalOptions } from '@xterm/xterm'
import type { HostInfo } from '../../shared/host'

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

type TerminalLook = Required<Pick<ITerminalOptions, 'fontFamily' | 'fontSize'>> &
  Pick<ITerminalOptions, 'windowsPty'> & { theme: typeof theme }

/**
 * So sehen alle Terminals der App aus. Die Zeichenbreite der Schrift bestimmt
 * die Spaltenzahl: Menlo gibt es unter Windows nicht.
 */
export function terminalLookFor(host: HostInfo): TerminalLook {
  if (host.id !== 'win32') return { fontFamily: 'Menlo, monospace', fontSize: 13, theme }
  return {
    fontFamily: '"Cascadia Mono", Consolas, monospace',
    fontSize: 13,
    theme,
    // Ohne diese Angabe rechnet xterm.js Umbruch und Größe wie für eine Unix-PTY.
    windowsPty: {
      backend: 'conpty',
      ...(host.windowsBuild === undefined ? {} : { buildNumber: host.windowsBuild })
    }
  }
}
