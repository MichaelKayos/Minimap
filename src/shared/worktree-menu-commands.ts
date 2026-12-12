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
  /** Der Ordner fehlt: Öffnen gesperrt, statt „Aufräumen“ „Eintrag entfernen …“. */
  missing: boolean
  merged: boolean
  /** Zusammengeführt, sauber und ohne laufende Session (Q17). */
  cleanable: boolean
  /**
   * Zusammengeführt, aber der Hauptordner steht nicht auf der Basis: statt „Aufräumen“ „Worktree entfernen …“
   * (worktree-management/18, Q39). Ist ein Eintrag gesperrt, sagt das Wort dahinter warum (`heldLabels` in der Oberfläche).
   */
  mergedElsewhere?: boolean | undefined
  /** Fehlt und ist nicht fremd gesperrt: „Eintrag entfernen …“ entfernt ihn (`isPruneCandidate`). */
  removable: boolean
  /** „Sauber“ oder „n Commits voraus“ ohne laufende Session: „Worktree entfernen …“ (worktree-management/17, `removeOffered`). */
  folderRemovable?: boolean
  /** Ginge, aber eine Session oder ein Terminal hält ihn: „Worktree entfernen …“ steht gesperrt, mit dem Wort dahinter. */
  removeHeld?: boolean
  /** „nicht vorbereitet“ (worktree-management/20): „Vorbereiten“ steht da. */
  unprepared?: boolean
  /** Und nichts hält ihn, auch keine freie Session: „Vorbereiten“ geht (`prepare` in der Oberfläche). */
  preparable?: boolean
  offers: { shell: boolean; merge: boolean; cleanUp: boolean; removeEntry: boolean }
}

const present = (s: Pick<WorktreeMenuState, 'missing'>): boolean => !s.missing

/** Es gibt etwas zusammenzuführen: Der Ordner ist da und nicht schon zusammengeführt. Menü ⋯ und Kopf der Ansicht. */
export const mergeable = (s: Pick<WorktreeMenuState, 'missing' | 'merged'>): boolean => present(s) && !s.merged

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
  'worktree-prepare': {
    title: (m) => m.sidebar.worktreeList.menu.prepare,
    visible: (s) => present(s) && s.unprepared === true,
    enabled: (s) => s.preparable === true,
    section: 'open'
  },
  'worktree-copy-path': { title: (m) => m.sidebar.worktreeList.menu.copyPath, section: 'copy' },
  'worktree-merge': {
    title: (m) => m.sidebar.worktreeList.menu.merge,
    enabled: (s) => mergeable(s) && s.offers.merge,
    section: 'merge'
  },
  'worktree-clean-up': {
    title: (m) => m.sidebar.worktreeList.menu.cleanUp,
    visible: (s) => present(s) && !s.mergedElsewhere,
    enabled: (s) => s.cleanable && s.offers.cleanUp,
    section: 'merge',
    danger: true
  },
  'worktree-remove': {
    title: (m) => m.sidebar.worktreeList.menu.removeWorktree,
    // Nie stumm gesperrt: bei offenen Änderungen, ohne Branch oder ohne lesbaren Zustand gar nicht.
    visible: (s) => present(s) && (s.folderRemovable === true || s.removeHeld === true),
    enabled: (s) => s.folderRemovable === true,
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

export type WorktreeMenuCommandId = keyof typeof worktreeMenuCommands
