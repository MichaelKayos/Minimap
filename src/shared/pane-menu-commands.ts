import type { Group } from './command-types'

/** Was das ⋯-Menü über eine Agenten-Session weiß (native-agent-sessions/80). */
export interface NativePaneMenu {
  /** Die Session hat einen Stand: Ihre Aktionen stehen im Menü. */
  actions: boolean
  /** Mit Begleitfläche: dazu Änderungen und Terminal. */
  desk: boolean
  /** Der Entwurf hat einen Plan (nur mit Begleitfläche). */
  plan: boolean
  /** Nur ansehen (beobachtet, getrennt, beschäftigt): Die Aktionen sind gesperrt. */
  viewOnly: boolean
  /** Beendet: „Verlauf lokal löschen“ statt Beenden. */
  ended: boolean
  /** Archiviert: „Wiederherstellen“ statt „Archivieren“ (native-agent-sessions/81). */
  archived: boolean
  /** Der Stand der Session ist bekannt; vorher steht Beenden nicht im Menü, wie das ■. */
  known: boolean
  /** Frei: Beenden geht; sonst nennt es den Grund. */
  free: boolean
}

/** Was das ⋯-Menü in der Kopfzeile eines Feldes weiß (app-rahmen/38). */
export interface PaneMenuState {
  canMoveToSidebar?: boolean
  /** Das Feld kann in einen anderen Tab umziehen (app-rahmen/100): Es zeigt etwas und steht nicht in einem Overlay. */
  movableToTab?: boolean
  locked?: boolean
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
  /** Eine Agenten-Session: ihre Aktionen und Beenden statt `pane-stop`. */
  native?: NativePaneMenu | undefined
}

const inPane = (s: PaneMenuState): boolean => s.inPane
const nativeAction = (visible: (n: NativePaneMenu) => boolean) =>
  ({
    visible: (s: PaneMenuState) => !!s.native?.actions && visible(s.native),
    enabled: (s: PaneMenuState) => !s.native?.viewOnly,
    section: 'native'
  }) as const
const always = () => true

/**
 * Umbenennen zuerst; bei einer Agenten-Session ihre Aktionen; dann, was jedes Feld
 * kann; Beenden ganz am Ende. Die Tasten sind die der Befehle unter „Gehe zu“: Das App-Menü übernimmt sie von hier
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
  // Dieselben Aktionen und Bedingungen wie früher im eigenen ⋯ der Agenten-Session.
  'pane-native-preview': { title: (m) => m.nativeActions.preview, ...nativeAction(always) },
  'pane-native-handoff': { title: (m) => m.nativeActions.handoff, ...nativeAction(always) },
  // „Arbeitsstand aus Chat“ (M15, Ticket 59).
  'pane-native-excerpts': { title: (m) => m.nativeActions.excerpts, ...nativeAction(always) },
  'pane-native-team': { title: (m) => m.nativeActions.team, ...nativeAction(always) },
  'pane-native-automation': { title: (m) => m.nativeActions.automation, ...nativeAction(always) },
  'pane-native-changes': { title: (m) => m.nativeDesk.changes, ...nativeAction((n) => n.desk) },
  'pane-native-terminal': { title: (m) => m.nativeDesk.terminal, ...nativeAction((n) => n.desk) },
  'pane-native-plan': { title: (m) => m.nativeDesk.plan, ...nativeAction((n) => n.desk && n.plan) },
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
    visible: (s) => s.inPane,
    section: 'layout'
  },
  'pane-split-down': {
    title: (m) => m.environment.pane.splitDown,
    keys: 'Mod+Shift+U',
    visible: (s) => s.inPane,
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
    visible: (s) => s.inPane && s.closable,
    enabled: (s) => !s.locked,
    section: 'layout'
  },
  // Ein Workspace-Tab oder ein neuer als Ziel (app-rahmen/100); auch allein im Tab.
  'pane-move-tab': {
    title: (m) => m.tabs.moveToTab,
    visible: (s) => s.inPane && !!s.movableToTab,
    enabled: (s) => !s.locked,
    section: 'layout'
  },
  'pane-balance': {
    title: (m) => m.environment.pane.balance,
    visible: (s) => s.inPane && s.closable,
    section: 'layout'
  },
  'pane-close': {
    title: (m) => m.environment.pane.close,
    visible: (s) => s.inPane && (s.closable || s.shell),
    enabled: (s) => !s.locked,
    section: 'close'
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
  },
  'pane-native-close': {
    title: (m) => m.nativeChat.nativeManagement.close,
    visible: (s) => !!s.native?.known && !s.native.ended,
    enabled: (s) => !!s.native?.free,
    reason: (m) => m.nativeChat.nativeManagement.interruptFirst,
    section: 'stop',
    danger: true
  },
  'pane-native-archive': {
    title: (m) => m.sidebar.menu.archive,
    visible: (s) => !!s.native?.ended && !s.native.archived,
    section: 'stop'
  },
  'pane-native-unarchive': {
    title: (m) => m.sidebar.menu.unarchive,
    visible: (s) => !!s.native?.ended && s.native.archived,
    section: 'stop'
  },
  'pane-native-delete-history': {
    title: (m) => m.nativeChat.nativeManagement.deleteHistory,
    visible: (s) => !!s.native?.ended,
    section: 'stop',
    danger: true
  }
} as const satisfies Group<string, PaneMenuState>

/** Die Einträge des Menüs, die das Feld einer Agenten-Session ausführt, ohne `pane-native-`. */
export type NativePaneCommand = keyof typeof paneMenuCommands extends infer Id
  ? Id extends `pane-native-${infer Name}`
    ? Name
    : never
  : never
/** Die Aktionen der Agenten-Session im Menü: alles außer Beenden, Löschen und Archiv. */
export type NativeSessionAction = Exclude<NativePaneCommand, 'close' | 'delete-history' | 'archive' | 'unarchive'>
