/**
 * Befehls-Register (user-interface/05, Review 5.2 O6): Kennung, Titel, Kürzel je System,
 * `visible`/`enabled` über einen kleinen Zustand. Was ein Befehl tut, steht in
 * einer Tabelle von Handlern je Gruppe bei dem, der ihn ausführt; Menü und Taste
 * rufen sie über `execute` (app-rahmen/49). App-Menü und Explorer-Menü: eigene Module.
 *
 * Die Kennungen sind stabil: Ist eine ausgeliefert, ändert sie sich nicht mehr
 * (E2E, `id` im nativen Menü, `data-command`). Statt umzubenennen kommt eine neue
 * Kennung dazu.
 *
 * Tasten stehen in einer Schreibweise: Accelerator von Electron, `Mod` ist Cmd
 * unter macOS und Strg sonst; wo die Systeme sich mehr unterscheiden, je System.
 */
import { acceleratorOf, matchesKeys, type KeyPress } from './command-keys'
import type { HostInfo } from './host'
import type { Messages } from './i18n'
import type { Command, Group } from './command-types'
import { paneMenuCommands } from './pane-menu-commands'
import type { GitCommitMenuCommandId } from './git-commit-commands'
import type { RibbonMenuCommandId } from './ribbon-menu-commands'
import { corePlugins, type CorePlugins } from './plugins'
import { uiCommandsOf, withPlugins } from './plugins/registry'

export type { Command, Group } from './command-types'
export { paneMenuCommands } from './pane-menu-commands'

type PlatformId = HostInfo['id']

/** Was ein Befehl tut, je Kennung; `false`: Er nimmt die Taste gerade nicht. */
export type Handlers<Id extends string, C> = { readonly [id in Id]?: (context: C) => boolean | void }

/** Führt den Befehl aus der Tabelle aus; `false`, wenn es keinen Handler gibt oder er nicht wollte. */
export function execute<Id extends string, C>(handlers: Handlers<Id, C>, id: Id, context: C): boolean {
  const run = handlers[id]
  return !!run && run(context) !== false
}

/** Der Befehl aus `ids`, dessen Taste das Ereignis trifft. */
export function commandForKey<Id extends string>(
  event: KeyPress,
  group: Group<Id, never>,
  ids: readonly Id[],
  host: PlatformId
): Id | undefined {
  return ids.find((id) => {
    const keys = group[id].keys
    return keys !== undefined && matchesKeys(event, keys, host)
  })
}

/** Was das Menü einer Session über sie weiß. */
export interface SessionMenuState {
  native?: boolean
  /** Kachel (nativ) oder Baum. */
  place: 'tile' | 'tree'
  /** Ort bekannt oder Terminal offen. */
  openable: boolean
  canOpenBeside: boolean
  canMoveToSidebar?: boolean
  renameBlocked: string | undefined
  /** Läuft nirgends mehr. */
  ended: boolean
  resuming: boolean
  /** Claude Code fehlt. */
  startBlocked: string | undefined
  /** `stopOption`. */
  stop: { blocked?: string | undefined } | undefined
  stopping: boolean
  ticket: boolean
  /** Hängt an einem Ticket oder Feature (sessions/55). */
  linked: boolean
  /** Es gibt ein laufendes Feature, an das sie kommen könnte. */
  linkable: boolean
}

const inTree = ({ place }: SessionMenuState): boolean => place === 'tree'

/** Folge des Menüs; die Kachel zeigt nur, was sie ausführt. */
export const sessionMenuCommands = {
  'session-open': {
    title: (m) => m.sidebar.menu.open,
    // Die Taste gehört dem Baum (Enter auf der Zeile); hier steht sie nur im Menü.
    keys: 'Enter',
    visible: (s) => inTree(s) || s.openable
  },
  // Ein fester Tab; steht sie schon in einem, kommt dieser nach vorn (app-rahmen/92, Entscheidung 5).
  'session-new-tab': {
    title: (m) => m.tabs.openInNewTab,
    visible: (s) => inTree(s) || s.openable,
    enabled: (s) => s.openable
  },
  'session-beside': { title: (m) => m.sidebar.menu.beside, visible: inTree, enabled: (s) => s.canOpenBeside },
  'session-right-sidebar': { title: (m) => m.sidebar.toRightSidebar, visible: (s) => !!s.canMoveToSidebar },
  'session-rename': {
    title: (m) => m.sidebar.menu.rename,
    enabled: (s) => !s.renameBlocked,
    reason: (_m, s) => s.renameBlocked,
    blockedTitle: (m, reason) => m.environment.sessionMenu.renameBlocked(reason),
    section: 'edit'
  },
  'session-ticket': { title: (m) => m.sidebar.menu.openTicket, visible: (s) => inTree(s) && s.ticket, section: 'edit' },
  'session-link': {
    title: (m, s) => (s.linked ? m.sidebar.menu.changeLink : m.sidebar.menu.link),
    visible: (s) => inTree(s) && (s.linked || s.linkable),
    section: 'edit'
  },
  'session-resume': {
    title: (m) => m.sidebar.menu.resume,
    visible: (s) => s.ended,
    enabled: (s) => !s.startBlocked && !s.resuming,
    reason: (_m, s) => s.startBlocked,
    section: 'resume'
  },
  'session-stop': {
    title: (m, s) => (inTree(s) ? m.sidebar.menu.endSession : m.sidebar.menu.stop),
    visible: (s) => !s.native && !s.ended && (inTree(s) || !!s.stop),
    enabled: (s) => !!s.stop && !s.stop.blocked && !s.stopping,
    reason: (_m, s) => s.stop?.blocked,
    section: 'stop',
    danger: true
  },
  // Eine Agenten-Session nur beendet (native-agent-sessions/81).
  'session-archive': {
    title: (m) => m.sidebar.menu.archive,
    visible: (s) => inTree(s) && (!s.native || s.ended),
    section: 'stop'
  }
} as const satisfies Group<string, SessionMenuState>

export type SessionMenuCommandId = keyof typeof sessionMenuCommands
export const sessionMenuCommandIds = Object.keys(sessionMenuCommands) as [
  SessionMenuCommandId,
  ...SessionMenuCommandId[]
]

export interface TreeHeadingState {
  /** Die Art der Überschrift bestimmt, was sich dort öffnen oder starten lässt. */
  kind: 'fold' | 'ticket' | 'feature' | 'loose' | 'terminals' | 'other'
  /** `undefined`: nicht klappbar. */
  expanded: boolean | undefined
  count: number
  archiving: boolean
  startBlocked: string | undefined
}

export const treeHeadingCommands = {
  'tree-archive-all': {
    title: (m, s) => m.sidebar.menu.archiveAll(s.count),
    visible: (s) => s.kind === 'fold' && s.count > 0,
    enabled: (s) => !s.archiving
  },
  'ticket-open': { title: (m) => m.sidebar.menu.openTicket, visible: (s) => s.kind === 'ticket' },
  'tree-new-session': {
    title: (m) => m.sidebar.menu.startSessionHere,
    visible: (s) => s.kind === 'ticket' || s.kind === 'feature' || s.kind === 'loose',
    enabled: (s) => !s.startBlocked,
    reason: (_m, s) => s.startBlocked
  },
  'tree-new-terminal': {
    title: (m) => m.environment.shell.newTerminal,
    visible: (s) => s.kind === 'terminals'
  },
  'tree-toggle': {
    title: (m, s) => (s.expanded ? m.sidebar.menu.collapse : m.sidebar.menu.expand),
    visible: (s) => s.expanded !== undefined,
    section: 'toggle'
  }
} as const satisfies Group<string, TreeHeadingState>

type TreeHeadingCommandId = keyof typeof treeHeadingCommands

export interface FeatureMenuState {
  configured: boolean
  /** Feature eingestellt oder Claude Code fehlt. */
  startBlocked: string | undefined
  /** Im geöffneten Epic (workflow-board/50). */
  inOpenEpic: boolean
  /** Ob es Fastlane trägt (workflows/87); `undefined` an einem eingestellten Feature, dort fehlt der Eintrag. */
  fastlane?: boolean | undefined
  /** Wo die Karte in einer Liste steht, die sich ordnen lässt (workflow-board/61); sonst keine Einträge dafür. */
  place?: ListPlace | undefined
}

/** Erste und letzte Karte einer Liste, die sich ordnen lässt: „Nach oben“ bzw. „Nach unten“ gesperrt. */
export interface ListPlace {
  first: boolean
  last: boolean
}

const configured = (s: { configured: boolean }): boolean => s.configured

/** Was „Nach oben“ und „Nach unten“ lesen; `configured` haben Feature und Epic gemeinsam. */
type PlaceState = { configured: boolean; place?: ListPlace | undefined }

/**
 * „Nach oben“ und „Nach unten“ (Q104): Die Taste gilt an der Karte mit Fokus; die Übersicht der Kürzel zeigt sie
 * über die Einträge der Feature-Zeile (`commandPlaces`).
 */
const placeCommands = {
  up: {
    title: (m: Messages) => m.workflow.features.priority.moveUp,
    keys: 'Alt+Up',
    visible: (s: PlaceState) => !!s.place,
    enabled: (s: PlaceState) => !s.place?.first,
    section: 'order'
  },
  down: {
    title: (m: Messages) => m.workflow.features.priority.moveDown,
    keys: 'Alt+Down',
    visible: (s: PlaceState) => !!s.place,
    enabled: (s: PlaceState) => !s.place?.last,
    section: 'order'
  }
} as const

export const featureMenuCommands = {
  'feature-open': { title: (m) => m.workflow.features.menu.open },
  'feature-start-session': {
    title: (m) => m.workflow.features.menu.startSession,
    enabled: (s) => !s.startBlocked && s.configured,
    reason: (_m, s) => s.startBlocked
  },
  'feature-edit': { title: (m) => m.workflow.features.menu.edit, section: 'edit' },
  'feature-set-fastlane': {
    title: (m) => m.workflow.features.menu.setFastlane,
    visible: (s) => s.fastlane === false,
    section: 'edit'
  },
  'feature-remove-fastlane': {
    title: (m) => m.workflow.features.menu.removeFastlane,
    visible: (s) => s.fastlane === true,
    section: 'edit'
  },
  'feature-epic': { title: (m) => m.workflow.features.menu.epic, enabled: configured, section: 'edit' },
  'feature-remove-from-epic': {
    title: (m) => m.workflow.features.menu.removeFromEpic,
    visible: (s) => s.inOpenEpic,
    section: 'edit'
  },
  'feature-move-up': placeCommands.up,
  'feature-move-down': placeCommands.down
} as const satisfies Group<string, FeatureMenuState>

type FeatureMenuCommandId = keyof typeof featureMenuCommands

export interface EpicMenuState {
  configured: boolean
  /** Im Verzeichnis eingetragen. */
  listed: boolean
  /** Claude Code fehlt (workflow-board/57). */
  startBlocked: string | undefined
  /** Wo die Karte unter den eingetragenen Epics steht (workflow-board/61); ohne Eintrag lässt sie sich nicht ordnen. */
  place?: ListPlace | undefined
}

const listed = (s: EpicMenuState): boolean => s.listed

export const epicMenuCommands = {
  'epic-open': { title: (m) => m.workflow.features.epics.menu.open },
  // Auch für ein nicht eingetragenes Epic: Seine Features gibt es trotzdem (workflow-board/57).
  'epic-start-session': {
    title: (m) => m.workflow.features.epics.menu.startSession,
    enabled: (s) => !s.startBlocked && s.configured,
    reason: (_m, s) => s.startBlocked
  },
  'epic-register': {
    title: (m) => m.workflow.features.epics.menu.register,
    visible: (s) => !s.listed,
    enabled: configured,
    section: 'register'
  },
  // Ohne Strich nach „Öffnen“: Eingetragen steht „Eintragen“ nicht da.
  'epic-new-feature': { title: (m) => m.workflow.features.epics.menu.newFeature, visible: listed, enabled: configured },
  'epic-assign': { title: (m) => m.workflow.features.epics.menu.assign, visible: listed, enabled: configured },
  'epic-edit': {
    title: (m) => m.workflow.features.epics.menu.edit,
    visible: listed,
    enabled: configured,
    section: 'edit'
  },
  'epic-delete': {
    title: (m) => m.workflow.features.epics.menu.delete,
    visible: listed,
    enabled: configured,
    section: 'edit',
    danger: true
  },
  'epic-move-up': placeCommands.up,
  'epic-move-down': placeCommands.down
} as const satisfies Group<string, EpicMenuState>

type EpicMenuCommandId = keyof typeof epicMenuCommands

type PaneMenuCommandId = keyof typeof paneMenuCommands

/** Was das Menü einer Shell im Baum weiß (terminal/45). */
interface ShellMenuState {
  restartBlocked?: boolean
  canMoveToSidebar?: boolean
  locked?: boolean
  /** Die Shell ist beendet: „Neu öffnen“ steht vorn, wie in ihrer Kopfzeile (Entscheidung 21). */
  ended: boolean
}

/** Rechtsklick und Umschalt+F10 auf einer Shell im Reiter „Sessions“: wie ✕ und „Neu öffnen“ auf Kachel und Feld. */
export const shellMenuCommands = {
  'shell-reopen': {
    title: (m, s) => (s.restartBlocked ? m.environment.terminal.reconnect : m.environment.shellClose.reopen),
    visible: (s) => s.ended
  },
  // Wie bei einer Session (app-rahmen/92): ein fester Tab mit dem Terminal.
  'shell-new-tab': { title: (m) => m.tabs.openInNewTab },
  'shell-rename': { title: (m) => m.environment.shell.rename },
  'shell-right-sidebar': { title: (m) => m.sidebar.toRightSidebar, visible: (s) => !!s.canMoveToSidebar },
  'shell-close': { title: (m) => m.environment.shellClose.close, enabled: (s) => !s.locked }
} as const satisfies Group<string, ShellMenuState>

type ShellMenuCommandId = keyof typeof shellMenuCommands

/** „Ordner ▾“ in der Titelzeile, unter den zuletzt geöffneten Ordnern (app-rahmen/29). */
export const folderMenuCommands = {
  'folder-choose': { title: (m) => m.environment.titleBar.folder.openFolder },
  'folder-sandbox': { title: (m) => m.sandbox.create },
  'folder-start-page': { title: (m) => m.environment.titleBar.folder.startPage },
  // Nur im Fenster einer Sandbox (sandbox-projekt/08).
  'folder-sandbox-remove': {
    title: (m) => m.sandbox.removal.action,
    visible: (s) => s.sandbox,
    section: 'remove',
    danger: true
  }
} as const satisfies Group<string, { sandbox: boolean }>

export type FolderMenuCommandId = keyof typeof folderMenuCommands

/** Der Pfeil an „Neues Ticket“ im Board. */
export const boardNewMenuCommands = {
  'board-new-bug': { title: (m) => m.workflow.board.newBug }
} as const satisfies Group<string, void>

export type BoardNewMenuCommandId = keyof typeof boardNewMenuCommands

/** Aktionen für Vorlagen, gespeicherte Ansichten und die ungespeicherte Ansicht im Workspace-Menü. */
export const workspaceMenuCommands = {
  'workspace-edit': { title: (m) => m.workspace.edit, visible: (kind) => kind === 'preset' },
  // Die ungespeicherte Ansicht lässt sich nur verwerfen; Name und Kopie gibt ihr erst „Als Ansicht speichern …“.
  'workspace-rename': { title: (m) => m.workspace.rename, visible: (kind) => kind !== 'draft' },
  'workspace-duplicate': { title: (m) => m.workspace.duplicate, visible: (kind) => kind !== 'draft' },
  'workspace-remove': { title: (m) => m.workspace.remove, danger: true }
} as const satisfies Group<string, 'preset' | 'view' | 'draft'>

type WorkspaceMenuCommandId = keyof typeof workspaceMenuCommands
/**
 * Knöpfe und Kürzel der Oberfläche; Tasten in einem Widget (Baum, Liste, Menü)
 * sind keine Befehle. `scope` sagt, wo die Taste gilt: `window` im ganzen Fenster,
 * die übrigen in einer Ansicht oder an einem Element. Ein engerer Bereich darf
 * eine Taste des Fensters für sich nehmen (Strg+F auf Board, Feature Backlog und Inbox).
 */
const coreUiCommands = {
  'provider-first': { title: (m) => m.providerSettings.quickSlots.first, keys: 'Mod+F6', scope: 'window' },
  'provider-second': { title: (m) => m.providerSettings.quickSlots.second, keys: 'Mod+F7', scope: 'window' },
  'provider-third': { title: (m) => m.providerSettings.quickSlots.third, keys: 'Mod+F8', scope: 'window' },
  // Die Suche (suche/02, Q13, Q20): auch auf der Startseite und vor dem Terminal; Strg+K der Shell geht dafür verloren.
  'app-search': { title: (m) => m.search.open, keys: 'Mod+K', scope: 'window' },
  'link-open': { title: (m) => m.files.markdown.openHere },
  'link-beside': { title: (m) => m.files.markdown.openBeside },
  'link-background': { title: (m) => m.files.markdown.openBackground },
  'workspace-switcher': { title: (m) => m.workspace.switch, keys: 'Mod+Shift+L', scope: 'window' },
  // Die Übersicht der Tastenkürzel (hotkeys-anzeigen/04), auch auf der Startseite; nicht beim Tippen in einem
  // Feld, Editor oder Terminal (`questionMarkOpens`). Das Kürzel mit Zusatztaste steht im App-Menü (`key-overview`).
  'key-overview-question-mark': { title: (m) => m.keyOverview.title, keys: '?', scope: 'window' },
  'folder-recent': { title: (m) => m.environment.titleBar.folder.recent },
  'board-new-ticket': { title: (m) => m.workflow.board.newTicket, keys: 'N', scope: 'board' },
  'board-filter': { title: (m) => m.workflow.board.search, keys: '/', scope: 'board' },
  'ticket-status': { title: (m) => m.workflow.statusMenu.label },
  // Die Suche mit „Sessions“ (suche/07, Q13); auf Board, Feature Backlog und Inbox der Filter der Seite.
  'sessions-search': { title: (m) => m.search.openSessions, keys: 'Mod+F', scope: 'window' },
  'document-selection-close': { title: (m) => m.selectionActions.close, keys: 'Escape', scope: 'selection-actions' },
  'document-selection': { title: (m) => m.selectionActions.title, keys: 'Alt+F10', scope: 'markdown' },
  'document-find': { title: (m) => m.documentFind.title, keys: 'Mod+F', scope: 'markdown' },
  'document-edit': { title: (m) => m.files.markdown.editBlock, keys: 'Mod+Shift+P', scope: 'window' },
  'document-focus': { title: (m) => m.files.preview.focusMode, keys: 'Mod+Shift+Y', scope: 'window' },
  'native-find': { title: (m) => m.nativeChat.find, keys: 'Mod+F', scope: 'native-chat' },
  'features-search': { title: (m) => m.workflow.features.search, keys: 'Mod+F', scope: 'features' },
  // „⋯“ in der Kopfzeile des Feature Backlogs, auch in der Suche als Aktion (workflow-board/62).
  'requirements-import': { title: (m) => m.workflow.requirementsImport.open },
  'board-search': { title: (m) => m.workflow.board.search, keys: 'Mod+F', scope: 'board' },
  'history-back': {
    title: (m) => m.environment.titleBar.back,
    keys: { darwin: 'Command+[', other: 'Alt+Left' },
    scope: 'window'
  },
  'history-forward': {
    title: (m) => m.environment.titleBar.forward,
    keys: { darwin: 'Command+]', other: 'Alt+Right' },
    scope: 'window'
  },
  // Die Karte nimmt Entf und Rücktaste über Vue (`@keydown.delete`); hier steht die Taste für `aria-keyshortcuts`.
  // `@keydown.delete` nimmt Entf und Rückschritt; unter macOS ist es die Rückschritt-Taste (⌫).
  'recent-forget': { title: (m) => m.start.forget, keys: { darwin: 'Backspace', other: 'Delete' } },
  'ticket-move-back': { title: (m) => m.workflow.board.moveBack, keys: 'Alt+Left', scope: 'board-ticket' },
  'ticket-move-forward': { title: (m) => m.workflow.board.moveForward, keys: 'Alt+Right', scope: 'board-ticket' }
} as const satisfies Group<string, void>

/** Der Kern und die Befehle der Kern-Erweiterungen (erweiterungen/05); eine ID beider scheitert beim Übersetzen. */
export const uiCommands = withPlugins(coreUiCommands, uiCommandsOf<CorePlugins, Messages>(corePlugins)) satisfies Group<
  string,
  void
>

export type UiCommandId = keyof typeof uiCommands

export type CommandId =
  | SessionMenuCommandId
  | TreeHeadingCommandId
  | FeatureMenuCommandId
  | EpicMenuCommandId
  | PaneMenuCommandId
  | RibbonMenuCommandId
  | ShellMenuCommandId
  | FolderMenuCommandId
  | BoardNewMenuCommandId
  | WorkspaceMenuCommandId
  | UiCommandId
  | GitCommitMenuCommandId

export interface MenuEntry<Id extends string> {
  id: Id
  label: string
  enabled: boolean
  reason?: string | undefined
  /** Ohne Tooltip (`blockedTitle`). */
  plainLabel: string
  separated: boolean
  danger: boolean
  keys?: string | undefined
}

/** Die sichtbaren Einträge in ihrer Folge. */
export function menuEntries<Id extends string, S>(
  group: Group<Id, NoInfer<S>>,
  m: Messages,
  state: S,
  host: PlatformId
): MenuEntry<Id>[] {
  const entries: MenuEntry<Id>[] = []
  let section: string | undefined
  for (const id of Object.keys(group) as Id[]) {
    const command: Command<S> = group[id]
    if (command.visible && !command.visible(state)) continue
    const enabled = command.enabled?.(state) ?? true
    const label = command.title(m, state)
    const reason = enabled ? undefined : command.reason?.(m, state)
    entries.push({
      id,
      label,
      enabled,
      reason,
      plainLabel: reason ? (command.blockedTitle?.(m, reason) ?? reason) : label,
      separated: entries.length > 0 && command.section !== section,
      danger: !!command.danger,
      keys: command.keys && acceleratorOf(command.keys, host)
    })
    section = command.section
  }
  return entries
}

export function commandTitle(m: Messages, id: UiCommandId): string {
  return uiCommands[id].title(m)
}

type WithKeys<G> = { [id in keyof G]: G[id] extends { keys: unknown } ? id : never }[keyof G]

/** Das Kürzel eines Befehls der Oberfläche als Accelerator dieses Systems. */
export function commandKeys(host: PlatformId, id: WithKeys<typeof uiCommands>): string {
  return acceleratorOf(uiCommands[id].keys, host)
}
