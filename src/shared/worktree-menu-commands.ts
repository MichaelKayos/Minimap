/**
 * Das Menü ⋯ eines Worktrees als Teil des Registers (`commands.ts`, dort auch
 * wieder exportiert): aus commands.ts gelöst, dort wären es zu viele Zeilen
 * (worktree-management/20).
 */
import type { Group } from './command-types'
import type { HostInfo } from './host'

type PlatformId = HostInfo['id']

/**
 * Was das Menü ⋯ eines Worktrees im Reiter „Worktrees“ weiß (worktree-management/09,
 * Q30). Die Schalter unter `offers` sagen, was es schon gibt: Shell im Worktree
 * (worktree-management/22), Zusammenführen (worktree-management/10), Aufräumen und Eintrag
 * entfernen (worktree-management/11).
 */
export interface WorktreeMenuState {
  host: PlatformId
  /** Der Ordner fehlt: Öffnen fehlt, statt „Aufräumen“ „Eintrag entfernen …“. */
  missing: boolean
  merged: boolean
  /** Zusammengeführt, sauber und ohne laufende Session (Q17). */
  cleanable: boolean
  /** Ginge, aber eine Session, ein Terminal oder eine fremde Sperre hält ihn: „Aufräumen“ steht gesperrt, mit dem Wort dahinter (`heldLabels` in der Oberfläche). */
  cleanUpHeld?: boolean
  /** Fehlt und ist nicht fremd gesperrt: „Eintrag entfernen …“ entfernt ihn (`isPruneCandidate`). */
  removable: boolean
  /** „Sauber“ oder „n Commits voraus“ ohne laufende Session: „Worktree entfernen …“ (worktree-management/17, `removeOffered`). */
  folderRemovable?: boolean
  /** Ginge, aber eine Session, ein Terminal oder eine fremde Sperre hält ihn: „Worktree entfernen …“ steht gesperrt, mit dem Wort dahinter. */
  removeHeld?: boolean
  /** „nicht vorbereitet“ (worktree-management/20): „Vorbereiten“ steht da. */
  unprepared?: boolean
  /** Und nichts hält ihn, auch keine freie Session: „Vorbereiten“ geht (`prepare` in der Oberfläche). */
  preparable?: boolean
  offers: { shell: boolean; merge: boolean; cleanUp: boolean; removeEntry: boolean }
}

const present = (s: Pick<WorktreeMenuState, 'missing'>): boolean => !s.missing

/** Es gibt etwas zusammenzuführen: Der Ordner ist da und nicht schon zusammengeführt. */
const mergeable = (s: Pick<WorktreeMenuState, 'missing' | 'merged'>): boolean => present(s) && !s.merged

/**
 * Nie stumm gesperrt (worktree-management/33): Was zum Zustand nicht passt, fehlt. Gesperrt steht
 * nur da, was gerade etwas hält, mit dem Wort dahinter.
 */
export const worktreeMenuCommands = {
  'worktree-open-folder': {
    title: (m, s) => m.sidebar.worktreeList.menu.openFolder[s.host],
    visible: present,
    section: 'open'
  },
  'worktree-open-terminal': {
    title: (m) => m.sidebar.worktreeList.menu.openTerminal,
    visible: (s) => present(s) && s.offers.shell,
    section: 'open'
  },
  'worktree-prepare': {
    title: (m) => m.sidebar.worktreeList.menu.prepare,
    visible: (s) => present(s) && s.unprepared === true,
    enabled: (s) => s.preparable === true,
    section: 'open'
  },
  'worktree-copy-path': { title: (m) => m.sidebar.worktreeList.menu.copyPath, section: 'copy' },
  'worktree-merge': {
    title: (m) => m.sidebar.worktreeList.menu.merge,
    visible: (s) => mergeable(s) && s.offers.merge,
    section: 'merge'
  },
  'worktree-clean-up': {
    title: (m) => m.sidebar.worktreeList.menu.cleanUp,
    visible: (s) => present(s) && s.offers.cleanUp && (s.cleanable || s.cleanUpHeld === true),
    enabled: (s) => s.cleanable,
    section: 'merge',
    danger: true
  },
  'worktree-remove': {
    title: (m) => m.sidebar.worktreeList.menu.removeWorktree,
    // Bei offenen Änderungen, ohne Branch oder ohne lesbaren Zustand gar nicht.
    visible: (s) => present(s) && (s.folderRemovable === true || s.removeHeld === true),
    enabled: (s) => s.folderRemovable === true,
    section: 'merge',
    danger: true
  },
  'worktree-remove-entry': {
    title: (m) => m.sidebar.worktreeList.menu.removeEntry,
    visible: (s) => s.missing && s.removable && s.offers.removeEntry,
    section: 'merge',
    danger: true
  }
} as const satisfies Group<string, WorktreeMenuState>

/** Die Werkzeuge des Hauptordners (worktree-management/31): Er hat keinen Schritt und ist nie aufzuräumen. */
export const mainFolderCommands = {
  'worktree-open-folder': worktreeMenuCommands['worktree-open-folder'],
  'worktree-open-terminal': worktreeMenuCommands['worktree-open-terminal'],
  'worktree-copy-path': worktreeMenuCommands['worktree-copy-path']
} as const satisfies Group<string, WorktreeMenuState>

export type WorktreeMenuCommandId = keyof typeof worktreeMenuCommands
