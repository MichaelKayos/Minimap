/**
 * Das Menü der App im Befehls-Register (technik/140, app-rahmen/49): Titel,
 * Kürzel, Untermenü und Abschnitt, ob ein Eintrag wählbar ist und wer ihn
 * ausführt. Ein Befehl mit `window: true` geht als `app.commandRequested` an das
 * Fenster vorn; die übrigen führt der Hauptprozess aus (`menu/menu.ts`). Die
 * Rollen von Electron (Bearbeiten, Neu laden, Vollbild …) stehen nicht hier:
 * Verhalten und Kürzel bringt Electron mit.
 *
 * Die Kennungen sind die `id` der Einträge im nativen Menü und stabil (Kopf von
 * `commands.ts`); E2E klickt sie über diese Kennung.
 *
 * Kürzel: Unter Windows und Linux nimmt Strg+Umschalt+Buchstabe `claude` nichts
 * weg: Das Terminal schickt dafür dasselbe Steuerzeichen wie für Strg+Buchstabe,
 * und das bleibt für Claude Code. Strg+O allein ist dort „Transcript zeigen“,
 * darum öffnet Strg+Umschalt+O den Ordner. Unter macOS gilt Cmd, das xterm.js
 * nie anfasst.
 */
import { paneMenuCommands, type Command, type Group } from './commands'
import { acceleratorOf, type KeySpec } from './command-keys'
import type { HostInfo } from './host'
import type { Messages } from './i18n'

type PlatformId = HostInfo['id']

/** Was das Menü der App über den Stand weiß. */
export interface AppMenuState {
  host: PlatformId
  /** Das Fenster vorn zeigt eine Umgebung. */
  inEnvironment: boolean
  /** Claude Code ist bereit (app-rahmen/32). */
  claudeReady: boolean
  /** Eine Performance-Aufzeichnung läuft. */
  recording: boolean
}

/** Die Untermenüs mit Einträgen aus dem Register. */
export type AppSubmenu = 'file' | 'view' | 'go' | 'diagnostics' | 'help'

export interface AppMenuCommand extends Command<AppMenuState> {
  menu: AppSubmenu
  /** Abschnitt im Untermenü; zwischen zwei Abschnitten ein Strich. */
  section: string
  /** Geht als Ereignis an das Fenster, in dem gewählt wurde; sonst führt der Hauptprozess ihn aus. */
  window?: true
}

const inEnvironment = (state: AppMenuState): boolean => state.inEnvironment
const startsSession = (state: AppMenuState): boolean => state.inEnvironment && state.claudeReady

/** Die Befehle unter „Gehe zu“; ihre Titel stehen unter `menu.go`. */
export type GoCommand = Exclude<keyof Messages['menu']['go'], 'label'>

/** Ein Eintrag unter „Gehe zu“: geht an das Fenster einer Umgebung. */
const go = (command: GoCommand, section: string, keys: KeySpec): AppMenuCommand & { readonly window: true } => ({
  title: (m) => m.menu.go[command],
  keys,
  scope: 'app',
  enabled: inEnvironment,
  menu: 'go',
  section,
  window: true
})

export const appMenuCommands = {
  'new-session': {
    title: (m) => m.menu.file.newSession,
    keys: 'Mod+N',
    scope: 'app',
    enabled: startsSession,
    menu: 'file',
    section: 'file',
    window: true
  },
  'new-session-dialog': {
    title: (m) => m.menu.file.newSessionDialog,
    keys: 'Mod+Shift+N',
    scope: 'app',
    enabled: startsSession,
    menu: 'file',
    section: 'file',
    window: true
  },
  // Auch ohne Claude Code (terminal/46, Entscheidung 4): nur `inEnvironment`, nicht `startsSession`.
  // „Neues Terminal“ wie in VS Code (Entscheidung 17); Ctrl auch unter macOS: Cmd+Umschalt+` gehört
  // dort dem Fensterwechsel. Das Fenster erkennt die Taste an ihrer Lage (`Backquote`, `frame/new-terminal-key.ts`),
  // nicht am Zeichen; das Menü zeigt sie nur (`registerAccelerator: false` in `menu-template.ts`).
  'new-terminal': {
    title: (m) => m.menu.file.newTerminal,
    keys: 'Control+Shift+`',
    scope: 'app',
    enabled: inEnvironment,
    menu: 'file',
    section: 'file',
    window: true
  },
  'file-search': {
    title: (m) => m.menu.file.fileSearch,
    keys: 'Mod+P',
    scope: 'app',
    enabled: inEnvironment,
    menu: 'file',
    section: 'file',
    window: true
  },
  'open-folder': {
    title: (m) => m.menu.file.openFolder,
    keys: { darwin: 'Command+O', other: 'Control+Shift+O' },
    scope: 'app',
    menu: 'file',
    section: 'file'
  },
  'project-setup': {
    title: (m) => m.menu.file.setup,
    enabled: inEnvironment,
    menu: 'file',
    section: 'file',
    window: true
  },
  // Wie „Datei suchen“ mit Strg allein: So kennt man „Speichern“ überall.
  save: {
    title: (m) => m.menu.file.save,
    keys: 'Mod+S',
    scope: 'app',
    enabled: inEnvironment,
    menu: 'file',
    section: 'file',
    window: true
  },
  'auto-save': { title: (m) => m.menu.file.autoSave, menu: 'file', section: 'file' },
  'start-page': { title: (m) => m.menu.file.startPage, menu: 'file', section: 'file' },
  'sidebar-toggle': {
    title: (m) => m.menu.view.sidebar,
    enabled: inEnvironment,
    menu: 'view',
    section: 'sidebar',
    window: true
  },
  // Dieselben Kürzel wie die Rollen `resetZoom`, `zoomIn` und `zoomOut`.
  'zoom-reset': { title: (m) => m.menu.view.resetZoom, keys: 'Mod+0', scope: 'app', menu: 'view', section: 'zoom' },
  'zoom-in': { title: (m) => m.menu.view.zoomIn, keys: 'Mod+Plus', scope: 'app', menu: 'view', section: 'zoom' },
  'zoom-out': { title: (m) => m.menu.view.zoomOut, keys: 'Mod+-', scope: 'app', menu: 'view', section: 'zoom' },
  language: { title: (m) => m.language.menu, menu: 'view', section: 'language' },
  'go-backToGrid': go('backToGrid', 'view', 'Mod+Shift+G'),
  'go-features': go('features', 'view', 'Mod+Shift+F'),
  // Die Reiter der Seitenleiste (sessions/42); Strg+Umschalt+S war „Session wechseln“.
  'go-explorer': go('explorer', 'view', 'Mod+Shift+E'),
  'go-sessions': go('sessions', 'view', 'Mod+Shift+S'),
  'go-nextNeedsYou': go('nextNeedsYou', 'view', 'Mod+Shift+A'),
  // Das aktive Feld teilen und vergrößern (app-rahmen/38, 42): dieselben Tasten wie im ⋯-Menü des Feldes.
  'go-splitRight': go('splitRight', 'pane', paneMenuCommands['pane-split-right'].keys),
  'go-splitDown': go('splitDown', 'pane', paneMenuCommands['pane-split-down'].keys),
  'go-maximize': go('maximize', 'pane', paneMenuCommands['pane-maximize'].keys),
  // Das aktive Feld schließen (app-rahmen/41); Strg+W bleibt bei der Rolle `close` des Fensters.
  'go-closePane': go('closePane', 'pane', 'Mod+Shift+W'),
  // Das Nachbarfeld in Pfeilrichtung. Die App fängt es vor dem Terminal ab (`terminal-keys.ts`).
  'go-paneLeft': go('paneLeft', 'neighbour', 'Mod+Alt+Left'),
  'go-paneRight': go('paneRight', 'neighbour', 'Mod+Alt+Right'),
  'go-paneUp': go('paneUp', 'neighbour', 'Mod+Alt+Up'),
  'go-paneDown': go('paneDown', 'neighbour', 'Mod+Alt+Down'),
  // Unter macOS steht „Über Minimap“ als Rolle im App-Menü.
  about: { title: (m) => m.menu.help.about, visible: ({ host }) => host !== 'darwin', menu: 'help', section: 'about' },
  'log-folder': { title: (m) => m.menu.help.logFolder, menu: 'help', section: 'log' },
  'diagnostics-start': {
    title: (m) => m.menu.diagnostics.start,
    enabled: ({ recording }) => !recording,
    menu: 'diagnostics',
    section: 'diagnostics'
  },
  'diagnostics-stop': {
    title: (m) => m.menu.diagnostics.stop,
    enabled: ({ recording }) => recording,
    menu: 'diagnostics',
    section: 'diagnostics'
  },
  'diagnostics-folder': { title: (m) => m.menu.diagnostics.openFolder, menu: 'diagnostics', section: 'diagnostics' },
  'diagnostics-crash-folder': {
    title: (m) => m.menu.diagnostics.openCrashFolder,
    menu: 'diagnostics',
    section: 'diagnostics'
  },
  // Im Paket der einzige Weg zu den Entwicklerwerkzeugen: Rolle und Kürzel gibt es dort nicht (technik/182).
  'diagnostics-devtools': { title: (m) => m.menu.diagnostics.devTools, menu: 'diagnostics', section: 'diagnostics' }
} as const satisfies Group<string, AppMenuState> & { readonly [id: string]: AppMenuCommand }

export type AppMenuCommandId = keyof typeof appMenuCommands

const appMenuIds = Object.keys(appMenuCommands) as AppMenuCommandId[]

/** Die Befehle, die das Register ans Fenster schickt. */
export type WindowCommandId = {
  [id in AppMenuCommandId]: (typeof appMenuCommands)[id] extends { window: true } ? id : never
}[AppMenuCommandId]

export const windowCommandIds = appMenuIds.filter(
  (id): id is WindowCommandId => (appMenuCommands[id] as AppMenuCommand).window === true
) as [WindowCommandId, ...WindowCommandId[]]

/** Die Befehle, die der Hauptprozess selbst ausführt; „Sprache“ ist nur ein Untermenü. */
export type MainCommandId = Exclude<AppMenuCommandId, WindowCommandId | 'language'>

export type GoCommandId = `go-${GoCommand}`

/** Die Kürzel eines Befehls des App-Menüs als Accelerator dieses Systems; leer ohne Kürzel. */
export function appMenuKeys(host: PlatformId, id: AppMenuCommandId): string {
  const keys = (appMenuCommands[id] as AppMenuCommand).keys
  return keys === undefined ? '' : acceleratorOf(keys, host)
}

/**
 * Die Buchstaben, die mit Strg+Umschalt zum Menü gehören. Das Terminal gibt sie
 * nicht an `claude` weiter, damit das Menü sie bekommt.
 */
export function menuLettersWithCtrlShift(host: PlatformId): ReadonlySet<string> {
  const letters = appMenuIds.flatMap((id) => {
    const match = /^Control\+Shift\+([A-Z])$/.exec(appMenuKeys(host, id))
    return match ? [match[1]!.toLowerCase()] : []
  })
  return new Set(letters)
}
