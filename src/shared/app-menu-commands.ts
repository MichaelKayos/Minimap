/**
 * Das Menü der App im Befehls-Register (technik/140). Unter Tauri wäre es eine
 * Liste plus eine Kennung zurück. Die Rollen von Electron (Bearbeiten, Neu
 * laden, Vollbild …) stehen nicht hier: Verhalten und Kürzel bringt Electron mit.
 */
import { sameKey, type Command, type Group } from './commands'
import type { HostInfo } from './host'
import type { Messages } from './i18n'
import { acceleratorOf, type MenuCommand } from './menu-keys'

type PlatformId = HostInfo['id']

const menuKey =
  (command: MenuCommand) =>
  (host: PlatformId): string =>
    acceleratorOf(host, command)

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

const inEnvironment = (state: AppMenuState): boolean => state.inEnvironment
const startsSession = (state: AppMenuState): boolean => state.inEnvironment && state.claudeReady
const go = (command: MenuCommand & keyof Messages['menu']['go']): Command<AppMenuState> => ({
  title: (m) => m.menu.go[command],
  keys: menuKey(command),
  enabled: inEnvironment
})

/** Die Kennungen sind die `id` der Einträge im nativen Menü; E2E und `menu.ts` fragen danach. */
export const appMenuCommands = {
  'new-session': { title: (m) => m.menu.file.newSession, keys: menuKey('newSession'), enabled: startsSession },
  'new-session-dialog': {
    title: (m) => m.menu.file.newSessionDialog,
    keys: menuKey('newSessionDialog'),
    enabled: startsSession
  },
  // Auch ohne Claude Code (Entscheidung 4): nur `inEnvironment`, nicht `startsSession`.
  'new-terminal': { title: (m) => m.menu.file.newTerminal, keys: menuKey('newTerminal'), enabled: inEnvironment },
  'file-search': { title: (m) => m.menu.file.fileSearch, keys: menuKey('fileSearch'), enabled: inEnvironment },
  'open-folder': { title: (m) => m.menu.file.openFolder, keys: menuKey('openFolder') },
  'project-setup': { title: (m) => m.menu.file.setup, enabled: inEnvironment },
  save: { title: (m) => m.menu.file.save, keys: menuKey('save'), enabled: inEnvironment },
  'auto-save': { title: (m) => m.menu.file.autoSave },
  'start-page': { title: (m) => m.menu.file.startPage },
  'sidebar-toggle': { title: (m) => m.menu.view.sidebar, enabled: inEnvironment },
  // Dieselben Kürzel wie die Rollen `resetZoom`, `zoomIn` und `zoomOut`.
  'zoom-reset': { title: (m) => m.menu.view.resetZoom, keys: sameKey('CommandOrControl+0') },
  'zoom-in': { title: (m) => m.menu.view.zoomIn, keys: sameKey('CommandOrControl+Plus') },
  'zoom-out': { title: (m) => m.menu.view.zoomOut, keys: sameKey('CommandOrControl+-') },
  language: { title: (m) => m.language.menu },
  'go-backToGrid': go('backToGrid'),
  'go-features': go('features'),
  'go-explorer': go('explorer'),
  'go-sessions': go('sessions'),
  'go-nextNeedsYou': go('nextNeedsYou'),
  'go-splitRight': go('splitRight'),
  'go-splitDown': go('splitDown'),
  'go-maximize': go('maximize'),
  'go-closePane': go('closePane'),
  'go-paneLeft': go('paneLeft'),
  'go-paneRight': go('paneRight'),
  'go-paneUp': go('paneUp'),
  'go-paneDown': go('paneDown'),
  // Unter macOS steht „Über Minimap“ als Rolle im App-Menü.
  about: { title: (m) => m.menu.help.about, visible: ({ host }) => host !== 'darwin' },
  'log-folder': { title: (m) => m.menu.help.logFolder },
  'diagnostics-start': { title: (m) => m.menu.diagnostics.start, enabled: ({ recording }) => !recording },
  'diagnostics-stop': { title: (m) => m.menu.diagnostics.stop, enabled: ({ recording }) => recording },
  'diagnostics-folder': { title: (m) => m.menu.diagnostics.openFolder }
} as const satisfies Group<string, AppMenuState>

export type AppMenuCommandId = keyof typeof appMenuCommands
