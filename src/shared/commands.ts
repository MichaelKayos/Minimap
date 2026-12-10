/**
 * Befehls-Register (technik/140, Review 5.2 O6): Kennung, Titel, Kürzel je System,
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
import type { HostInfo } from './host'
import type { Messages } from './i18n'

type PlatformId = HostInfo['id']

/** Die Taste eines Befehls: `Mod+Shift+G`, oder je System. */
export type KeySpec = string | { readonly darwin: string; readonly other: string }

export interface Command<S> {
  title(m: Messages, state: S): string
  keys?: KeySpec
  /**
   * Wo die Taste gilt; nur für die Prüfung, dass keine zwei Befehle im selben Bereich eine Taste teilen
   * (`tests/unit/shared/commands.test.ts`). Ohne: Die Taste steht nur im Menü (etwa die eines Befehls aus „Gehe zu“ im ⋯-Menü).
   */
  scope?: string
  visible?(state: S): boolean
  enabled?(state: S): boolean
  reason?(m: Messages, state: S): string | undefined
  /** Titel gesperrt ohne Tooltip; sonst der Grund. */
  blockedTitle?(m: Messages, reason: string): string
  /** Der Abschnitt im Menü: Zwischen zwei Abschnitten steht ein Strich, nie zuoberst. */
  section?: string
  danger?: true
}

export type Group<Id extends string, S> = { readonly [id in Id]: Command<S> }

/** Was ein Befehl tut, je Kennung; `false`: Er nimmt die Taste gerade nicht. */
export type Handlers<Id extends string, C> = { readonly [id in Id]?: (context: C) => boolean | void }

/** Führt den Befehl aus der Tabelle aus; `false`, wenn es keinen Handler gibt oder er nicht wollte. */
export function execute<Id extends string, C>(handlers: Handlers<Id, C>, id: Id, context: C): boolean {
  const run = handlers[id]
  return !!run && run(context) !== false
}

/** Accelerator von Electron für dieses System: `Mod` wird `Command` bzw. `Control`. */
export function acceleratorOf(keys: KeySpec, host: PlatformId): string {
  const spec = typeof keys === 'string' ? keys : host === 'darwin' ? keys.darwin : keys.other
  return spec.replace(/^Mod\+/, host === 'darwin' ? 'Command+' : 'Control+')
}

/** Was `matchesKeys` an einem Tastatur-Ereignis (`KeyboardEvent`) liest. */
export interface KeyPress {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  shiftKey: boolean
  isComposing?: boolean
  getModifierState?: (key: string) => boolean
}

/** Namen im Accelerator, die `KeyboardEvent.key` anders schreibt. */
const EVENT_KEYS: Record<string, string> = {
  Left: 'ArrowLeft',
  Right: 'ArrowRight',
  Up: 'ArrowUp',
  Down: 'ArrowDown',
  Plus: '+',
  Esc: 'Escape'
}

/**
 * AltGr ohne Alt (Linux). Unter Windows kommt AltGr als Strg+Alt und scheitert an
 * den Zusatztasten; happy-dom meldet AltGraph mit jedem Alt, darum zählt es nur ohne.
 */
const altGraph = (event: KeyPress): boolean => !!event.getModifierState?.('AltGraph') && !event.getModifierState('Alt')

/**
 * Trifft das Ereignis die Taste? Zusatztasten müssen genau stimmen. Ein Zeichen
 * ohne Zusatztaste (`/`, `N`) gilt mit und ohne Umschalt: Auf manchen
 * Tastaturen braucht es sie (`/` ist auf der deutschen Umschalt+7). AltGr und ein
 * Eingabe-Editor treffen nie.
 */
export function matchesKeys(event: KeyPress, keys: KeySpec, host: PlatformId): boolean {
  if (event.isComposing || altGraph(event)) return false
  const parts = acceleratorOf(keys, host).split('+')
  const key = parts.pop() ?? ''
  const has = (modifier: string): boolean => parts.includes(modifier)
  if (event.ctrlKey !== has('Control') || event.metaKey !== has('Command') || event.altKey !== has('Alt')) return false
  const character = key.length === 1
  if (!(character && parts.length === 0) && event.shiftKey !== has('Shift')) return false
  return character ? event.key.toLowerCase() === key.toLowerCase() : event.key === (EVENT_KEYS[key] ?? key)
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
  'session-beside': { title: (m) => m.sidebar.menu.beside, visible: inTree, enabled: (s) => s.canOpenBeside },
  'session-rename': {
    title: (m) => m.sidebar.menu.rename,
    enabled: (s) => !s.renameBlocked,
    reason: (_m, s) => s.renameBlocked,
    blockedTitle: (m, reason) => m.environment.sessionMenu.renameBlocked(reason),
    section: 'edit'
  },
  'session-archive': { title: (m) => m.sidebar.menu.archive, visible: inTree, section: 'edit' },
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
    title: (m) => m.sidebar.menu.stop,
    visible: (s) => !s.ended && (inTree(s) || !!s.stop),
    enabled: (s) => !!s.stop && !s.stop.blocked && !s.stopping,
    reason: (_m, s) => s.stop?.blocked,
    section: 'stop',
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
}

const configured = (s: { configured: boolean }): boolean => s.configured

export const featureMenuCommands = {
  'feature-open': { title: (m) => m.workflow.features.menu.open },
  'feature-start-session': {
    title: (m) => m.workflow.features.menu.startSession,
    enabled: (s) => !s.startBlocked && s.configured,
    reason: (_m, s) => s.startBlocked
  },
  'feature-edit': { title: (m) => m.workflow.features.menu.edit, section: 'edit' },
  'feature-epic': { title: (m) => m.workflow.features.menu.epic, enabled: configured, section: 'edit' },
  'feature-remove-from-epic': {
    title: (m) => m.workflow.features.menu.removeFromEpic,
    visible: (s) => s.inOpenEpic,
    section: 'edit'
  }
} as const satisfies Group<string, FeatureMenuState>

type FeatureMenuCommandId = keyof typeof featureMenuCommands

export interface EpicMenuState {
  configured: boolean
  /** Im Verzeichnis eingetragen. */
  listed: boolean
  /** Claude Code fehlt (workflow-board/57). */
  startBlocked: string | undefined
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
 * Umbenennen zuerst; dann, was jedes Feld kann; Beenden ganz am Ende. Die Tasten sind
 * die der Befehle unter „Gehe zu“: Das App-Menü übernimmt sie von hier
 * (`app-menu-commands.ts`); im ⋯-Menü stehen sie nur zur Anzeige.
 */
export const paneMenuCommands = {
  'pane-rename': {
    title: (m) => m.environment.pane.rename,
    visible: (s) => s.session,
    enabled: (s) => !s.renameBlocked,
    reason: (_m, s) => s.renameBlocked,
    section: 'session'
  },
  'pane-beside': {
    title: (m) => m.environment.split.openBeside,
    visible: (s) => s.inPane && s.popup,
    section: 'layout'
  },
  'pane-split-right': {
    title: (m) => m.environment.pane.splitRight,
    keys: 'Mod+Shift+D',
    visible: inPane,
    section: 'layout'
  },
  'pane-split-down': {
    title: (m) => m.environment.pane.splitDown,
    keys: 'Mod+Shift+U',
    visible: inPane,
    section: 'layout'
  },
  // Unter 330 px steht der Knopf nicht mehr in der Kopfzeile, nur noch hier.
  'pane-maximize': {
    title: (m, s) => (s.maximized ? m.environment.pane.restore : m.environment.pane.maximize),
    keys: 'Mod+Shift+M',
    visible: (s) => s.inPane && s.closable,
    section: 'layout'
  },
  'pane-close': {
    title: (m) => m.environment.pane.close,
    visible: (s) => s.inPane && s.closable,
    section: 'close'
  },
  'pane-stop': {
    title: (m) => m.environment.sessionHeader.stop,
    visible: (s) => s.stoppable,
    enabled: (s) => !s.stopping,
    section: 'stop',
    danger: true
  }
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
  'worktree-open-folder': {
    title: (m, s) => m.sidebar.worktreeList.menu.openFolder[s.host],
    enabled: present,
    section: 'open'
  },
  'worktree-open-terminal': {
    title: (m) => m.sidebar.worktreeList.menu.openTerminal,
    enabled: (s) => present(s) && s.offers.shell,
    section: 'open'
  },
  'worktree-copy-path': { title: (m) => m.sidebar.worktreeList.menu.copyPath, section: 'copy' },
  'worktree-merge': {
    title: (m) => m.sidebar.worktreeList.menu.merge,
    enabled: (s) => present(s) && !s.merged && s.offers.merge,
    section: 'merge'
  },
  'worktree-clean-up': {
    title: (m) => m.sidebar.worktreeList.menu.cleanUp,
    visible: present,
    enabled: (s) => s.cleanable && s.offers.cleanUp,
    section: 'merge',
    danger: true
  },
  'worktree-remove-entry': {
    title: (m) => m.sidebar.worktreeList.menu.removeEntry,
    visible: (s) => s.missing && s.removable,
    enabled: (s) => s.offers.removeEntry,
    section: 'merge',
    danger: true
  }
} as const satisfies Group<string, WorktreeMenuState>

type WorktreeMenuCommandId = keyof typeof worktreeMenuCommands

/** Was das Menü einer Shell im Baum weiß (terminal/45). */
interface ShellMenuState {
  /** Die Shell ist beendet: „Neu öffnen“ steht vorn, wie in ihrer Kopfzeile (Entscheidung 21). */
  ended: boolean
}

/** Rechtsklick und Umschalt+F10 auf einer Shell im Reiter „Sessions“: wie ✕ und „Neu öffnen“ auf Kachel und Feld. */
export const shellMenuCommands = {
  'shell-reopen': { title: (m) => m.environment.shellClose.reopen, visible: (s) => s.ended },
  'shell-close': { title: (m) => m.environment.shellClose.close }
} as const satisfies Group<string, ShellMenuState>

type ShellMenuCommandId = keyof typeof shellMenuCommands

/** „Ordner ▾“ in der Titelzeile, unter den zuletzt geöffneten Ordnern (app-rahmen/29). */
export const folderMenuCommands = {
  'folder-choose': { title: (m) => m.environment.titleBar.folder.openFolder },
  'folder-start-page': { title: (m) => m.environment.titleBar.folder.startPage }
} as const satisfies Group<string, void>

export type FolderMenuCommandId = keyof typeof folderMenuCommands

/** Der Pfeil an „Neues Ticket“ im Board. */
export const boardNewMenuCommands = {
  'board-new-bug': { title: (m) => m.workflow.board.newBug }
} as const satisfies Group<string, void>

export type BoardNewMenuCommandId = keyof typeof boardNewMenuCommands

/**
 * Knöpfe und Kürzel der Oberfläche; Tasten in einem Widget (Baum, Liste, Menü)
 * sind keine Befehle. `scope` sagt, wo die Taste gilt: `window` im ganzen Fenster,
 * die übrigen in einer Ansicht oder an einem Element. Ein engerer Bereich darf
 * eine Taste des Fensters für sich nehmen (Strg+F in der Feature-Übersicht).
 */
export const uiCommands = {
  'folder-recent': { title: (m) => m.environment.titleBar.folder.recent },
  'board-new-ticket': { title: (m) => m.workflow.board.newTicket, keys: 'N', scope: 'board' },
  'board-filter': { title: (m) => m.workflow.board.search, keys: '/', scope: 'board' },
  'ticket-status': { title: (m) => m.workflow.statusMenu.label },
  'sessions-search': { title: (m) => m.sidebar.search, keys: 'Mod+F', scope: 'window' },
  'features-search': { title: (m) => m.workflow.features.search, keys: 'Mod+F', scope: 'features' },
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
  'recent-forget': { title: (m) => m.start.forget, keys: 'Delete' },
  'ticket-move-back': { title: (m) => m.workflow.board.moveBack, keys: 'Alt+Left', scope: 'board-ticket' },
  'ticket-move-forward': { title: (m) => m.workflow.board.moveForward, keys: 'Alt+Right', scope: 'board-ticket' }
} as const satisfies Group<string, void>

export type UiCommandId = keyof typeof uiCommands

export type CommandId =
  | SessionMenuCommandId
  | TreeHeadingCommandId
  | FeatureMenuCommandId
  | EpicMenuCommandId
  | PaneMenuCommandId
  | WorktreeMenuCommandId
  | ShellMenuCommandId
  | FolderMenuCommandId
  | BoardNewMenuCommandId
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

const LABEL_WORDS: Record<string, string> = { Control: 'Ctrl', Command: 'Cmd', Left: '←', Right: '→' }
const ARIA_WORDS: Record<string, string> = {
  Command: 'Meta',
  Left: 'ArrowLeft',
  Right: 'ArrowRight',
  Up: 'ArrowUp',
  Down: 'ArrowDown'
}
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
