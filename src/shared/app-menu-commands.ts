/**
 * Das Menü der App im Befehls-Register (user-interface/05, app-rahmen/49): Titel,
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
import { corePlugins, type CorePlugins } from './plugins'
import { inMenuOrder, menuCommandsOf } from './plugins/registry'
import { pluginRibbonAreas, RIBBON_AREAS, type PluginRibbonArea } from './ribbon-areas'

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
  /** Im Terminal bleibt die Taste beim Prozess; das Terminal fängt sie nicht für das Menü ab. */
  terminalKeeps?: true
}

const inEnvironment = (state: AppMenuState): boolean => state.inEnvironment
const startsSession = (state: AppMenuState): boolean => state.inEnvironment && state.claudeReady

/**
 * Die Befehle unter „Gehe zu“; ihre Titel stehen unter `menu.go`, die der Ribbon-Bereiche einer Erweiterung in
 * ihren Daten (erweiterungen/18).
 */
export type GoCommand = CoreGoCommand | PluginRibbonArea
/** Die Befehle unter „Gehe zu“ mit Titel unter `menu.go`. */
type CoreGoCommand = Exclude<keyof Messages['menu']['go'], 'label'>

/** Ein Eintrag unter „Gehe zu“: geht an das Fenster einer Umgebung. Sein Titel liest keinen Zustand. */
const go = (
  command: CoreGoCommand,
  section: string,
  keys: KeySpec
): Omit<AppMenuCommand, 'title'> & {
  title(m: Messages): string
  readonly window: true
  readonly keys: KeySpec
} => ({ ...goArea(command, section), keys, scope: 'app' })

/** Ein Eintrag unter „Gehe zu“ mit eigenem Titel, etwa aus dem Katalog einer Kern-Erweiterung. */
const goWith = (
  section: string,
  title: (m: Messages) => string
): Omit<AppMenuCommand, 'title'> & { title(m: Messages): string; readonly window: true } => ({
  title,
  enabled: inEnvironment,
  menu: 'go',
  section,
  window: true
})

/**
 * Ein Eintrag unter „Gehe zu“ ohne Kürzel: die Ribbon-Bereiche außer Sessions, Feature Backlog
 * und Dateien (app-rahmen/64, Entscheidung 16).
 */
const goArea = (
  command: CoreGoCommand,
  section: string
): Omit<AppMenuCommand, 'title'> & { title(m: Messages): string; readonly window: true } =>
  goWith(section, (m) => m.menu.go[command])

const coreAppMenuCommands = {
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
  // Strg auch unter macOS. Das Fenster fängt das Kürzel vor dem Terminal ab.
  'new-terminal': {
    title: (m) => m.menu.file.newTerminal,
    keys: 'Control+Shift+T',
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
  // Löst die Rolle `close` ab (app-rahmen/98): Mod+W (`go-closeTab`) schließt in einer Umgebung den Tab; am letzten Tab
  // und auf der Startseite ruft das Fenster hiernach. Wie das ✕ des Fensters.
  'window-close': { title: (m) => m.menu.file.close, menu: 'file', section: 'window' },
  'sidebar-toggle': {
    title: (m) => m.menu.view.sidebar,
    enabled: inEnvironment,
    menu: 'view',
    section: 'sidebar',
    window: true
  },
  // Wie die Quellcodeverwaltung in VS Code (git/06, G6); „Zurück zum Raster“ gab die Taste dafür ab.
  'git-bar-toggle': {
    title: (m) => m.menu.view.gitBar,
    keys: 'Mod+Shift+G',
    scope: 'app',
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
  'go-backToGrid': go('backToGrid', 'view', 'Mod+Shift+R'),
  'go-features': go('features', 'view', 'Mod+Shift+F'),
  // Die Bereiche Dateien und Sessions des Ribbons (früher Reiter der Seitenleiste, sessions/42); Strg+Umschalt+S war „Session wechseln“.
  'go-explorer': go('explorer', 'view', 'Mod+Shift+E'),
  'go-sessions': go('sessions', 'view', 'Mod+Shift+S'),
  'go-nextNeedsYou': go('nextNeedsYou', 'view', 'Mod+Shift+A'),
  // Die übrigen Ribbon-Bereiche in seiner Reihenfolge (`ribbon-areas.ts`); kein Kürzel, auch später nicht.
  // Ausnahme ist „Einstellungen“ unten.
  'go-workspace': goArea('workspace', 'areas'),
  'go-workflows': goArea('workflows', 'areas'),
  'go-workContexts': goArea('workContexts', 'areas'),
  'go-worktrees': goArea('worktrees', 'areas'),
  'go-projectMap': goArea('projectMap', 'areas'),
  // Die Seite Einstellungen (app-rahmen/75, 84): Strg+, (macOS Cmd+,) als Konvention der Systeme, Ausnahme von
  // Entscheidung 16 (Plan einstellungen-neu, Entscheidung 7). Nur mit geöffnetem Ordner, nicht auf der Startseite. Das
  // Terminal lässt die Taste dem Menü (`menuPunctuationWithCtrl`).
  'go-settings': go('settings', 'areas', 'Mod+,'),
  // Das aktive Feld teilen und vergrößern (app-rahmen/38, 42): dieselben Tasten wie im ⋯-Menü des Feldes.
  'go-splitRight': go('splitRight', 'pane', paneMenuCommands['pane-split-right'].keys),
  'go-splitDown': go('splitDown', 'pane', paneMenuCommands['pane-split-down'].keys),
  'go-maximize': go('maximize', 'pane', paneMenuCommands['pane-maximize'].keys),
  // Das aktive Feld schließen (app-rahmen/41); Mod+W schließt den Tab (`go-closeTab`).
  'go-closePane': go('closePane', 'pane', 'Mod+Shift+W'),
  // Das Nachbarfeld in Pfeilrichtung. Die App fängt es vor dem Terminal ab (`terminal-keys.ts`).
  'go-paneLeft': go('paneLeft', 'neighbour', 'Mod+Alt+Left'),
  'go-paneRight': go('paneRight', 'neighbour', 'Mod+Alt+Right'),
  'go-paneUp': go('paneUp', 'neighbour', 'Mod+Alt+Up'),
  'go-paneDown': go('paneDown', 'neighbour', 'Mod+Alt+Down'),
  // Die Tabs (app-rahmen/98, Plan `tabs.md`, Entscheidungen 10, 24, 25): Das Fenster fängt die Tasten vor dem Terminal ab
  // (`frame/tab-keys.ts`), das Menü zeigt sie nur. Strg+Bild ab/auf und Mod+1 bis 8 gelten daneben, ohne Eintrag. Strg+Tab
  // auch unter macOS mit Strg, wie im Browser.
  'go-nextTab': go('nextTab', 'tabs', 'Control+Tab'),
  'go-previousTab': go('previousTab', 'tabs', 'Control+Shift+Tab'),
  'go-lastTab': go('lastTab', 'tabs', 'Mod+9'),
  'go-newTab': go('newTab', 'tabs', 'Mod+T'),
  // Löst die Rolle `close` ab (ADR 0049): am letzten Tab das Fenster, auf der Startseite auch (`App.vue`), darum immer
  // wählbar. Das Menü nimmt die Taste selbst; im Terminal unter Windows und Linux schickt xterm.js Strg+W an die CLI, und
  // das Menü bekommt es nicht.
  'go-closeTab': {
    title: (m) => m.menu.go.closeTab,
    keys: 'Mod+W',
    scope: 'app',
    menu: 'go',
    section: 'tabs',
    window: true
  },
  // Für app-rahmen/99: den aktiven Tab in der Leiste verschieben.
  'go-moveTabLeft': go('moveTabLeft', 'tabs', 'Mod+Shift+PageUp'),
  'go-moveTabRight': go('moveTabRight', 'tabs', 'Mod+Shift+PageDown'),
  // Die Übersicht der Tastenkürzel (hotkeys-anzeigen/04), auch auf der Startseite; schaltet um. Strg+/ gehört
  // nicht dazu: Das Terminal schickt dafür Strg+_, in Claude Code „Rückgängig“. F1 nimmt das Terminal einer Session nicht
  // (`menuFunctionKeys`), die reine Shell behält es. Titel wie die Zeile der Übersicht, die `?` dazunimmt.
  'key-overview': {
    title: (m) => m.keyOverview.title,
    keys: { darwin: 'Command+/', other: 'F1' },
    scope: 'app',
    menu: 'help',
    section: 'keys',
    window: true
  },
  // Unter macOS steht „Über Minimap“ als Rolle im App-Menü.
  about: { title: (m) => m.menu.help.about, visible: ({ host }) => host !== 'darwin', menu: 'help', section: 'about' },
  'log-folder': { title: (m) => m.menu.help.logFolder, menu: 'help', section: 'log' },
  // Abgesicherter Start (erweiterungen/12, Q23): neu starten ohne Erweiterungen von Nutzern; auch `--safe-mode`.
  'restart-without-extensions': { title: (m) => m.extensions.safeMode.menu, menu: 'help', section: 'extensions' },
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
  // Im Paket der einzige Weg zu den Entwicklerwerkzeugen: Rolle und Kürzel gibt es dort nicht (security/07).
  'diagnostics-devtools': { title: (m) => m.menu.diagnostics.devTools, menu: 'diagnostics', section: 'diagnostics' }
} as const satisfies Group<string, AppMenuState> & { readonly [id: string]: AppMenuCommand }

/**
 * Wo „Gehe zu“ eines Ribbon-Bereichs einer Erweiterung steht: vor dem nächsten Bereich im Ribbon, der unter
 * „Bereiche“ steht, sonst vor „Einstellungen“ (erweiterungen/18). `order` ist die Folge des Ribbons; ohne Angabe
 * die des Kerns (für Nutzer-Bereiche `ribbonOrderWith`, erweiterungen/29).
 */
export function goPlace(area: string, order: readonly string[] = RIBBON_AREAS): string {
  const next = order
    .slice(order.indexOf(area) + 1)
    .find(
      (id) => (coreAppMenuCommands as Readonly<Record<string, { section?: string }>>)[`go-${id}`]?.section === 'areas'
    )
  return `go-${next ?? 'settings'}`
}

/**
 * „Gehe zu“ je Ribbon-Bereich der Kern-Erweiterungen: ohne Kürzel, Titel aus ihrem Katalog. In der Folge des Ribbons,
 * damit Bereiche vor demselben Befehl (etwa Pull Requests, Studio und Systemmonitor vor „Einstellungen“) wie dort stehen.
 */
const ribbonPlace = (area: string): number => (RIBBON_AREAS as readonly string[]).indexOf(area)
const pluginGoCommands = Object.fromEntries(
  pluginRibbonAreas
    .toSorted((one, other) => ribbonPlace(one.id) - ribbonPlace(other.id))
    .map(({ id, title }) => [`go-${id}`, { ...goWith('areas', (m) => title(m)), before: goPlace(id) }])
) as {
  readonly [K in PluginRibbonArea as `go-${K}`]: ReturnType<typeof goWith> & { before: string }
}

/**
 * Das Register des App-Menüs: der Kern und die Befehle der Kern-Erweiterungen (erweiterungen/03), in der Folge
 * des Menüs (`before`). Eine ID beider scheitert beim Übersetzen.
 */
export const appMenuCommands = inMenuOrder(coreAppMenuCommands, {
  ...menuCommandsOf<CorePlugins, Messages>(corePlugins),
  ...pluginGoCommands
}) satisfies Group<string, AppMenuState> & { readonly [id: string]: AppMenuCommand }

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

/**
 * Was die Oberfläche über `app.runCommand` ausführen darf (suche/02): jeder Befehl des
 * Menüs außer „Sprache“ (ein Untermenü) und „Automatisch speichern“ (ein Häkchen, das
 * Electron beim Klick umlegt).
 */
export type RunnableCommandId = Exclude<AppMenuCommandId, 'language' | 'auto-save'>

export const runnableCommandIds = appMenuIds.filter(
  (id): id is RunnableCommandId => id !== 'language' && id !== 'auto-save'
) as [RunnableCommandId, ...RunnableCommandId[]]

/** Die Kürzel eines Befehls des App-Menüs als Accelerator dieses Systems; leer ohne Kürzel. */
export function appMenuKeys(host: PlatformId, id: AppMenuCommandId): string {
  const keys = (appMenuCommands[id] as AppMenuCommand).keys
  return keys === undefined ? '' : acceleratorOf(keys, host)
}

/**
 * Die Buchstaben, die mit Strg+Umschalt zum Menü gehören. Das Terminal gibt sie
 * nicht an `claude` weiter, damit das Menü sie bekommt; außer denen mit `terminalKeeps`.
 */
export function menuLettersWithCtrlShift(host: PlatformId): ReadonlySet<string> {
  const letters = appMenuIds.flatMap((id) => {
    if ((appMenuCommands[id] as AppMenuCommand).terminalKeeps) return []
    const match = /^Control\+Shift\+([A-Z])$/.exec(appMenuKeys(host, id))
    return match ? [match[1]!.toLowerCase()] : []
  })
  return new Set(letters)
}

/**
 * Satzzeichen, die mit Strg allein zum Menü gehören (Strg+, für die Einstellungen). Das Terminal schickt für sie kein
 * Steuerzeichen an `claude`; ohne Abfangen bliebe die Taste bei xterm.js. Strg+- und Strg+0 gehören nicht dazu: Für sie
 * hat das Terminal eigene Zeichen.
 */
export function menuPunctuationWithCtrl(host: PlatformId): ReadonlySet<string> {
  const keys = appMenuIds.flatMap((id) => {
    const match = /^Control\+([,.;])$/.exec(appMenuKeys(host, id))
    return match ? [match[1]!] : []
  })
  return new Set(keys)
}

/**
 * Die Funktionstasten ohne Zusatztaste, die zum Menü gehören (F1 für die Übersicht
 * der Tastenkürzel). Das Terminal einer Session gibt sie nicht an `claude` weiter;
 * die reine Shell behält sie (`terminalKeysFor`).
 */
export function menuFunctionKeys(host: PlatformId): ReadonlySet<string> {
  return new Set(appMenuIds.map((id) => appMenuKeys(host, id)).filter((keys) => /^F\d{1,2}$/.test(keys)))
}

/**
 * Die Folge eines Untermenüs mit Einträgen von Nutzer-Erweiterungen (erweiterungen/28): wie `inMenuOrder`, aber ohne
 * Wurf. Ein Eintrag mit `before` steht vor seinem Eintrag des Kerns, sonst und bei einem unbekannten am Ende.
 */
export function menuOrder<U extends { readonly id: string; readonly before?: string | undefined }>(
  core: readonly string[],
  user: readonly U[]
): (string | U)[] {
  const known = new Set(core)
  const ordered = core.flatMap((id): (string | U)[] => [...user.filter(({ before }) => before === id), id])
  return [...ordered, ...user.filter(({ before }) => before === undefined || !known.has(before))]
}
