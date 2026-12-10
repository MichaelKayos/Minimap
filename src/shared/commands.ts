/**
 * Befehls-Register (technik/140, Review 5.2 O6): Kennung, Titel, Kürzel je System,
 * `visible`/`enabled` über einen kleinen Zustand. Was ein Befehl tut, entscheidet,
 * wer ihn ausführt. App-Menü und Explorer-Menü: eigene Module (nur main).
 */
import type { HostInfo } from './host'
import type { Messages } from './i18n'
import { acceleratorOf } from './menu-keys'

type PlatformId = HostInfo['id']

export interface Command<S> {
  title(m: Messages, state: S): string
  /** Accelerator von Electron. */
  keys?(host: PlatformId): string
  visible?(state: S): boolean
  enabled?(state: S): boolean
  reason?(m: Messages, state: S): string | undefined
  /** Titel gesperrt ohne Tooltip; sonst der Grund. */
  blockedTitle?(m: Messages, reason: string): string
  /** Strich davor, nie zuoberst. */
  separated?: true
  danger?: true
}

export type Group<Id extends string, S> = { readonly [id in Id]: Command<S> }

export const sameKey = (key: string) => (): string => key
const perHost =
  (darwin: string, other: string) =>
  (host: PlatformId): string =>
    host === 'darwin' ? darwin : other

/** Was das Menü einer Session über sie weiß. */
export interface SessionMenuState {
  /** Kachel (nativ) oder Baum. */
  place: 'tile' | 'tree'
  /** Ort bekannt oder Terminal offen. */
  openable: boolean
  canOpenBeside: boolean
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
}

const inTree = ({ place }: SessionMenuState): boolean => place === 'tree'

/** Folge des Menüs; die Kachel zeigt nur, was sie ausführt. */
export const sessionMenuCommands = {
  'session-open': {
    title: (m) => m.sidebar.menu.open,
    keys: sameKey('Enter'),
    visible: (s) => inTree(s) || s.openable
  },
  'session-beside': { title: (m) => m.sidebar.menu.beside, visible: inTree, enabled: (s) => s.canOpenBeside },
  'session-rename': {
    title: (m) => m.sidebar.menu.rename,
    enabled: (s) => !s.renameBlocked,
    reason: (_m, s) => s.renameBlocked,
    blockedTitle: (m, reason) => m.environment.sessionMenu.renameBlocked(reason),
    separated: true
  },
  'session-archive': { title: (m) => m.sidebar.menu.archive, visible: inTree },
  'session-ticket': { title: (m) => m.sidebar.menu.openTicket, visible: (s) => inTree(s) && s.ticket },
  'session-resume': {
    title: (m) => m.sidebar.menu.resume,
    visible: (s) => s.ended,
    enabled: (s) => !s.startBlocked && !s.resuming,
    reason: (_m, s) => s.startBlocked,
    separated: true
  },
  'session-stop': {
    title: (m) => m.sidebar.menu.stop,
    visible: (s) => !s.ended && (inTree(s) || !!s.stop),
    enabled: (s) => !!s.stop && !s.stop.blocked && !s.stopping,
    reason: (_m, s) => s.stop?.blocked,
    separated: true,
    danger: true
  }
} as const satisfies Group<string, SessionMenuState>

export type SessionMenuCommandId = keyof typeof sessionMenuCommands
export const sessionMenuCommandIds = Object.keys(sessionMenuCommands) as [
  SessionMenuCommandId,
  ...SessionMenuCommandId[]
]

export interface TreeHeadingState {
  /** Ordner, Ticket oder eine andere Gruppe. */
  kind: 'fold' | 'ticket' | 'other'
  /** `undefined`: nicht klappbar. */
  expanded: boolean | undefined
  searching: boolean
  count: number
  archiving: boolean
  startBlocked: string | undefined
}

export const treeHeadingCommands = {
  'tree-archive-all': {
    title: (m, s) => m.sidebar.menu.archiveAll(s.count),
    visible: (s) => s.kind === 'fold',
    enabled: (s) => !s.archiving
  },
  'ticket-open': { title: (m) => m.sidebar.menu.openTicket, visible: (s) => s.kind === 'ticket' },
  'ticket-new-session': {
    title: (m) => m.sidebar.menu.newSession,
    visible: (s) => s.kind === 'ticket',
    enabled: (s) => !s.startBlocked,
    reason: (_m, s) => s.startBlocked
  },
  'tree-toggle': {
    title: (m, s) => (s.expanded ? m.sidebar.menu.collapse : m.sidebar.menu.expand),
    enabled: (s) => s.expanded !== undefined && !s.searching,
    separated: true
  }
} as const satisfies Group<string, TreeHeadingState>

type TreeHeadingCommandId = keyof typeof treeHeadingCommands

export interface FeatureMenuState {
  configured: boolean
  /** Feature eingestellt oder Claude Code fehlt. */
  startBlocked: string | undefined
  /** Im geöffneten Epic (workflow-board/50). */
  inOpenEpic: boolean
}

const configured = (s: { configured: boolean }): boolean => s.configured

export const featureMenuCommands = {
  'feature-open': { title: (m) => m.workflow.features.menu.open },
  'feature-start-session': {
    title: (m) => m.workflow.features.menu.startSession,
    enabled: (s) => !s.startBlocked && s.configured,
    reason: (_m, s) => s.startBlocked
  },
  'feature-edit': { title: (m) => m.workflow.features.menu.edit, separated: true },
  'feature-epic': { title: (m) => m.workflow.features.menu.epic, enabled: configured },
  'feature-remove-from-epic': { title: (m) => m.workflow.features.menu.removeFromEpic, visible: (s) => s.inOpenEpic }
} as const satisfies Group<string, FeatureMenuState>

type FeatureMenuCommandId = keyof typeof featureMenuCommands

export interface EpicMenuState {
  configured: boolean
  /** Im Verzeichnis eingetragen. */
  listed: boolean
}

const listed = (s: EpicMenuState): boolean => s.listed

export const epicMenuCommands = {
  'epic-open': { title: (m) => m.workflow.features.epics.menu.open },
  'epic-register': {
    title: (m) => m.workflow.features.epics.menu.register,
    visible: (s) => !s.listed,
    enabled: configured,
    separated: true
  },
  'epic-new-feature': { title: (m) => m.workflow.features.epics.menu.newFeature, visible: listed, enabled: configured },
  'epic-assign': { title: (m) => m.workflow.features.epics.menu.assign, visible: listed, enabled: configured },
  'epic-edit': {
    title: (m) => m.workflow.features.epics.menu.edit,
    visible: listed,
    enabled: configured,
    separated: true
  },
  'epic-delete': {
    title: (m) => m.workflow.features.epics.menu.delete,
    visible: listed,
    enabled: configured,
    danger: true
  }
} as const satisfies Group<string, EpicMenuState>

type EpicMenuCommandId = keyof typeof epicMenuCommands

/** Was das ⋯-Menü in der Kopfzeile eines Feldes weiß (app-rahmen/38). */
export interface PaneMenuState {
  /** Die Kopfzeile steht in einem Feld der Anordnung; sonst gibt es nur die Einträge der Session. */
  inPane: boolean
  /** Das Feld zeigt eine Session: Umbenennen steht im Menü. */
  session: boolean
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
 * Was nur eine Session kann, zuerst; dann, was jedes Feld kann. Ohne Session
 * steht auch „Daneben öffnen“ nicht da, also braucht „Rechts teilen“ keinen Strich.
 */
export const paneMenuCommands = {
  'pane-rename': {
    title: (m) => m.environment.pane.rename,
    visible: (s) => s.session,
    enabled: (s) => !s.renameBlocked,
    reason: (_m, s) => s.renameBlocked
  },
  'pane-stop': {
    title: (m) => m.environment.sessionHeader.stop,
    visible: (s) => s.stoppable,
    enabled: (s) => !s.stopping,
    danger: true
  },
  'pane-beside': { title: (m) => m.environment.split.openBeside, visible: (s) => s.inPane && s.popup, separated: true },
  'pane-split-right': {
    title: (m) => m.environment.pane.splitRight,
    keys: (host) => acceleratorOf(host, 'splitRight'),
    visible: inPane
  },
  'pane-split-down': {
    title: (m) => m.environment.pane.splitDown,
    keys: (host) => acceleratorOf(host, 'splitDown'),
    visible: inPane
  },
  // Unter 330 px steht der Knopf nicht mehr in der Kopfzeile, nur noch hier.
  'pane-maximize': {
    title: (m, s) => (s.maximized ? m.environment.pane.restore : m.environment.pane.maximize),
    keys: (host) => acceleratorOf(host, 'maximize'),
    visible: (s) => s.inPane && s.closable
  },
  'pane-close': { title: (m) => m.environment.pane.close, visible: (s) => s.inPane && s.closable, separated: true }
} as const satisfies Group<string, PaneMenuState>

type PaneMenuCommandId = keyof typeof paneMenuCommands

/**
 * Was das Menü ⋯ eines Worktrees im Reiter „Worktrees“ weiß (worktree-management/09,
 * Q30). Die Schalter unter `offers` sagen, was es schon gibt: Shell im Worktree
 * (terminal/29), Zusammenführen (worktree-management/10), Aufräumen und Eintrag
 * entfernen (worktree-management/11).
 */
export interface WorktreeMenuState {
  host: PlatformId
  /** Der Ordner fehlt: Öffnen gesperrt, statt „Aufräumen“ „Eintrag entfernen …“. */
  missing: boolean
  merged: boolean
  /** Zusammengeführt, sauber und ohne laufende Session (Q17). */
  cleanable: boolean
  /** Fehlt und ist nicht fremd gesperrt: „Eintrag entfernen …“ entfernt ihn (`isPruneCandidate`). */
  removable: boolean
  offers: { shell: boolean; merge: boolean; cleanUp: boolean; removeEntry: boolean }
}

const present = (s: WorktreeMenuState): boolean => !s.missing

export const worktreeMenuCommands = {
  'worktree-open-folder': { title: (m, s) => m.sidebar.worktreeList.menu.openFolder[s.host], enabled: present },
  'worktree-open-terminal': {
    title: (m) => m.sidebar.worktreeList.menu.openTerminal,
    enabled: (s) => present(s) && s.offers.shell
  },
  'worktree-copy-path': { title: (m) => m.sidebar.worktreeList.menu.copyPath, separated: true },
  'worktree-merge': {
    title: (m) => m.sidebar.worktreeList.menu.merge,
    enabled: (s) => present(s) && !s.merged && s.offers.merge,
    separated: true
  },
  'worktree-clean-up': {
    title: (m) => m.sidebar.worktreeList.menu.cleanUp,
    visible: present,
    enabled: (s) => s.cleanable && s.offers.cleanUp,
    danger: true
  },
  'worktree-remove-entry': {
    title: (m) => m.sidebar.worktreeList.menu.removeEntry,
    visible: (s) => s.missing && s.removable,
    enabled: (s) => s.offers.removeEntry,
    danger: true
  }
} as const satisfies Group<string, WorktreeMenuState>

type WorktreeMenuCommandId = keyof typeof worktreeMenuCommands

/** Menüs an einem Knopf und Kürzel der Oberfläche; Tasten in einem Widget sind keine Befehle. */
export const uiCommands = {
  'folder-recent': { title: (m) => m.environment.titleBar.folder.recent },
  'folder-choose': { title: (m) => m.environment.titleBar.folder.openFolder },
  'folder-start-page': { title: (m) => m.environment.titleBar.folder.startPage },
  'board-new-ticket': { title: (m) => m.workflow.board.newTicket, keys: sameKey('N') },
  'board-new-bug': { title: (m) => m.workflow.board.newBug },
  'board-filter': { title: (m) => m.workflow.board.search, keys: sameKey('/') },
  'ticket-status': { title: (m) => m.workflow.statusMenu.label },
  'sessions-search': { title: (m) => m.sidebar.search, keys: perHost('Command+F', 'Control+F') },
  'features-search': { title: (m) => m.workflow.features.search, keys: perHost('Command+F', 'Control+F') },
  'history-back': { title: (m) => m.environment.titleBar.back, keys: perHost('Command+[', 'Alt+Left') },
  'history-forward': { title: (m) => m.environment.titleBar.forward, keys: perHost('Command+]', 'Alt+Right') },
  'recent-forget': { title: (m) => m.start.forget, keys: sameKey('Delete') },
  'ticket-move-back': { title: (m) => m.workflow.board.moveBack, keys: sameKey('Alt+Left') },
  'ticket-move-forward': { title: (m) => m.workflow.board.moveForward, keys: sameKey('Alt+Right') }
} as const satisfies Group<string, void>

export type UiCommandId = keyof typeof uiCommands

export type CommandId =
  | SessionMenuCommandId
  | TreeHeadingCommandId
  | FeatureMenuCommandId
  | EpicMenuCommandId
  | PaneMenuCommandId
  | WorktreeMenuCommandId
  | UiCommandId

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
      separated: !!command.separated && entries.length > 0,
      danger: !!command.danger,
      keys: command.keys?.(host)
    })
  }
  return entries
}

export function commandTitle(m: Messages, id: UiCommandId): string {
  return uiCommands[id].title(m)
}

type WithKeys<G> = { [id in keyof G]: G[id] extends { keys: unknown } ? id : never }[keyof G]

export function commandKeys(host: PlatformId, id: WithKeys<typeof uiCommands>): string {
  const command: Command<void> = uiCommands[id]
  return command.keys?.(host) ?? ''
}

const LABEL_WORDS: Record<string, string> = { Control: 'Ctrl', Command: 'Cmd', Left: '←', Right: '→' }
const ARIA_WORDS: Record<string, string> = { Command: 'Meta', Left: 'ArrowLeft', Right: 'ArrowRight' }
const translate = (keys: string, words: Record<string, string>): string =>
  keys
    .split('+')
    .map((part) => words[part] ?? part)
    .join('+')

/** Für Menü und Tooltip: `Ctrl+Shift+G`, `Alt+←`. */
export function keyLabel(keys: string): string {
  return translate(keys, LABEL_WORDS)
}

/** Für `aria-keyshortcuts`: `Meta+F`, `Alt+ArrowLeft`. */
export function ariaKeys(keys: string): string {
  return translate(keys, ARIA_WORDS)
}
