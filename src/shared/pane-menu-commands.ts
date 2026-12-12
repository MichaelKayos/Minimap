import type { Group } from './command-types'

/** Was das ⋯-Menü in der Kopfzeile eines Feldes weiß (app-rahmen/38). */
export interface PaneMenuState {
  canMoveToSidebar?: boolean
  locked?: boolean
  fixed?: boolean
  occupied?: boolean
  /** Die Kopfzeile steht in einem Feld der Anordnung; sonst gibt es nur die Einträge der Session. */
  inPane: boolean
  /** Das Feld zeigt eine Session: Umbenennen steht im Menü. */
  session: boolean
  shell: boolean
  renameBlocked: string | undefined
  /** Beenden geht (`stopOption`, nicht in der Leseansicht). */
  stoppable: boolean
  stopping: boolean
  /** Mit „Eine Session daneben öffnen“; nicht im leeren Feld. */
  popup: boolean
  /** Mehr als ein Feld ist offen. */
  closable: boolean
  /** Dieses Feld füllt gerade den ganzen Hauptbereich (app-rahmen/42). */
  maximized: boolean
}

const inPane = (s: PaneMenuState): boolean => s.inPane

/**
 * Umbenennen zuerst; dann, was jedes Feld kann; Beenden ganz am Ende. Die Tasten sind
 * die der Befehle unter „Gehe zu“: Das App-Menü übernimmt sie von hier
 * (`app-menu-commands.ts`); im ⋯-Menü stehen sie nur zur Anzeige.
 */
export const paneMenuCommands = {
  'pane-rename': {
    title: (m, s) => (s.shell ? m.environment.shell.rename : m.environment.pane.rename),
    visible: (s) => s.session || s.shell,
    enabled: (s) => !s.renameBlocked,
    reason: (_m, s) => s.renameBlocked,
    section: 'session'
  },
  'pane-beside': {
    title: (m) => m.environment.split.openBeside,
    visible: (s) => s.inPane && s.popup,
    section: 'layout'
  },
  'pane-right-sidebar': {
    title: (m) => m.sidebar.toRightSidebar,
    visible: (s) => !!s.canMoveToSidebar,
    section: 'layout'
  },
  'pane-split-right': {
    title: (m) => m.environment.pane.splitRight,
    keys: 'Mod+Shift+D',
    visible: (s) => s.inPane && !s.fixed,
    section: 'layout'
  },
  'pane-split-down': {
    title: (m) => m.environment.pane.splitDown,
    keys: 'Mod+Shift+U',
    visible: (s) => s.inPane && !s.fixed,
    section: 'layout'
  },
  // Unter 330 px steht der Knopf nicht mehr in der Kopfzeile, nur noch hier.
  'pane-maximize': {
    title: (m, s) => (s.maximized ? m.environment.pane.restore : m.environment.pane.maximize),
    keys: 'Mod+Shift+M',
    visible: (s) => s.inPane && s.closable,
    section: 'layout'
  },
  'pane-move': {
    title: (m) => m.environment.pane.move.action,
    visible: (s) => s.inPane && s.closable && !s.fixed,
    enabled: (s) => !s.locked,
    section: 'layout'
  },
  'pane-balance': {
    title: (m) => m.environment.pane.balance,
    visible: (s) => s.inPane && s.closable,
    section: 'layout'
  },
  'pane-close': {
    title: (m, s) => (s.fixed && s.occupied ? m.environment.pane.clear : m.environment.pane.close),
    visible: (s) => s.inPane && (s.closable || s.shell || (s.fixed === true && s.occupied === true)),
    enabled: (s) => !s.locked,
    section: 'close'
  },
  'pane-free-layout': {
    title: (m) => m.environment.pane.free,
    visible: (s) => s.inPane && s.fixed === true,
    section: 'layout'
  },
  'pane-lock': {
    title: (m, s) => (s.locked ? m.environment.pane.unlock : m.environment.pane.lock),
    visible: inPane,
    section: 'close'
  },
  'pane-close-shell': {
    title: (m) => m.environment.shellClose.close,
    visible: (s) => s.inPane && s.shell,
    enabled: (s) => !s.locked,
    section: 'stop',
    danger: true
  },
  'pane-stop': {
    title: (m) => m.environment.sessionHeader.stop,
    visible: (s) => s.stoppable,
    enabled: (s) => !s.stopping,
    section: 'stop',
    danger: true
  }
} as const satisfies Group<string, PaneMenuState>
