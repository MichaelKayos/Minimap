/**
 * Die Kürzel der Menü-Befehle, je System. Das Menü und die Tooltips lesen sie
 * hier, und das Terminal unter Windows und Linux lässt die mit Strg+Umschalt durch.
 *
 * Unter Windows und Linux nimmt Strg+Umschalt+Buchstabe `claude` nichts weg: Das Terminal
 * schickt dafür dasselbe Steuerzeichen wie für Strg+Buchstabe, und das bleibt
 * für Claude Code. Strg+O allein ist dort „Transcript zeigen“, darum öffnet
 * Strg+Umschalt+O den Ordner. Unter macOS gilt Cmd, das xterm.js nie anfasst.
 */
import type { HostInfo } from './host'

type PlatformId = HostInfo['id']

export type MenuCommand =
  | 'newSession'
  | 'newSessionDialog'
  | 'newTerminal'
  | 'fileSearch'
  | 'openFolder'
  | 'save'
  | 'backToGrid'
  | 'features'
  | 'explorer'
  | 'sessions'
  | 'nextNeedsYou'
  | 'splitRight'
  | 'splitDown'
  | 'maximize'
  | 'closePane'
  | 'paneLeft'
  | 'paneRight'
  | 'paneUp'
  | 'paneDown'

/** Windows und Linux: Strg, und Strg+Umschalt dort, wo Strg allein `claude` gehört. */
const CONTROL: { [command in MenuCommand]: string } = {
  newSession: 'Control+N',
  newSessionDialog: 'Control+Shift+N',
  // „Neues Terminal“ wie in VS Code (terminal/46, Entscheidung 17). Das Fenster erkennt es an der
  // Lage der Taste (`Backquote`), nicht am Zeichen: Das Menü zeigt es nur (`registerAccelerator: false`).
  newTerminal: 'Control+Shift+`',
  fileSearch: 'Control+P',
  openFolder: 'Control+Shift+O',
  // Wie „Datei suchen“ mit Strg allein: So kennt man „Speichern“ überall.
  save: 'Control+S',
  backToGrid: 'Control+Shift+G',
  features: 'Control+Shift+F',
  // Die Reiter der Seitenleiste (sessions/42); Strg+Umschalt+S war „Session wechseln“.
  explorer: 'Control+Shift+E',
  sessions: 'Control+Shift+S',
  nextNeedsYou: 'Control+Shift+A',
  // Das aktive Feld teilen (app-rahmen/38); bis dahin „Daneben öffnen …“.
  splitRight: 'Control+Shift+D',
  splitDown: 'Control+Shift+U',
  // Das aktive Feld vergrößern und zurück (app-rahmen/42).
  maximize: 'Control+Shift+M',
  // Das aktive Feld schließen (app-rahmen/41); Strg+W bleibt bei der Rolle `close` des Fensters.
  closePane: 'Control+Shift+W',
  // Das Nachbarfeld in Pfeilrichtung. Die App fängt es vor dem Terminal ab (`terminal-keys.ts`).
  paneLeft: 'Control+Alt+Left',
  paneRight: 'Control+Alt+Right',
  paneUp: 'Control+Alt+Up',
  paneDown: 'Control+Alt+Down'
}

/** Als Wert je System, nicht als Zweig: So bleibt jedes System für sich prüfbar. */
const ACCELERATORS: { [host in PlatformId]: { [command in MenuCommand]: string } } = {
  darwin: {
    newSession: 'Command+N',
    newSessionDialog: 'Command+Shift+N',
    // Ctrl wie in VS Code: Cmd+Umschalt+` gehört macOS (Fensterwechsel).
    newTerminal: 'Control+Shift+`',
    fileSearch: 'Command+P',
    openFolder: 'Command+O',
    save: 'Command+S',
    backToGrid: 'Command+Shift+G',
    features: 'Command+Shift+F',
    explorer: 'Command+Shift+E',
    sessions: 'Command+Shift+S',
    nextNeedsYou: 'Command+Shift+A',
    splitRight: 'Command+Shift+D',
    splitDown: 'Command+Shift+U',
    maximize: 'Command+Shift+M',
    closePane: 'Command+Shift+W',
    paneLeft: 'Command+Alt+Left',
    paneRight: 'Command+Alt+Right',
    paneUp: 'Command+Alt+Up',
    paneDown: 'Command+Alt+Down'
  },
  win32: CONTROL,
  linux: CONTROL
}

/** Für `accelerator` im Menü von Electron. */
export function acceleratorOf(host: PlatformId, command: MenuCommand): string {
  return ACCELERATORS[host][command]
}

/** So, wie das Menü das Kürzel schreibt: `Ctrl+Shift+G` bzw. `Cmd+Shift+G`. */
export function shortcutLabelOf(host: PlatformId, command: MenuCommand): string {
  return acceleratorOf(host, command).replace('Control', 'Ctrl').replace('Command', 'Cmd')
}

/**
 * Die Buchstaben, die mit Strg+Umschalt zum Menü gehören. Das Terminal gibt sie
 * nicht an `claude` weiter, damit das Menü sie bekommt.
 */
export function menuLettersWithCtrlShift(host: PlatformId): ReadonlySet<string> {
  const letters = Object.values(ACCELERATORS[host]).flatMap((accelerator) => {
    const match = /^Control\+Shift\+([A-Z])$/.exec(accelerator)
    return match ? [match[1]!.toLowerCase()] : []
  })
  return new Set(letters)
}
