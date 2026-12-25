/** Das Rechtsklick-Menü einer Datei oder eines Ordners (natives Menü) im Befehls-Register (user-interface/05). */
import type { Group } from './commands'
import type { HostInfo } from './host'

export type EntryPaneAction = 'move' | 'balance' | 'tab'

export interface EntryMenuOffer {
  /** „In Session einfügen“ ist wählbar. */
  canInsert: boolean
  /** Der Name der aktiven Session: Der Eintrag heißt dann „In „…“ einfügen“ (app-rahmen/39). */
  insertTitle?: string | undefined
  /** „Rechts daneben öffnen“ und „Darunter öffnen“ sind wählbar. */
  canOpenBeside: boolean
  /**
   * „Neue Session mit Datei…“ steht im Menü (session-templates/08): nur bei
   * einer Datei im Explorer, die sich erwähnen lässt. Bei Ordnern fehlt der
   * Eintrag ganz.
   */
  newSession: boolean
  /** „Neue Session mit Datei…“ ist wählbar: erst, wenn Claude Code bereit ist (app-rahmen/32). */
  canStartSession?: boolean | undefined
  /** So viele markierte Dateien nimmt „Neue Session mit Datei…“ mit; ab zwei nennt der Eintrag ihre Zahl (session-templates/10). */
  newSessionFiles: number
  /**
   * Die Datei steht schon in einem Feld (app-rahmen/39): „Feld aktivieren“ steht im Menü, „Rechts daneben öffnen“ und
   * „Darunter öffnen“ sind aus.
   */
  inPane?: boolean | undefined
  /** „Neu laden“ steht im Menü: nur im Kopfmenü der Vorschau einer Datei. */
  reload?: boolean | undefined
  /** Sperre des Feldes; nur im Menü der Vorschau, die das Feld zeigt. */
  paneLocked?: boolean | undefined
  /** Geteilter Workspace im Kopfmenü der Datei. */
  paneLayout?: 'free' | undefined
  /** „In Tab verschieben …“ steht im Kopfmenü der Datei (app-rahmen/100): Ihr Feld kann in einen anderen Tab umziehen. */
  paneTab?: boolean | undefined
  /** „Im Standardprogramm öffnen“ ist wählbar: Es gibt ein Ziel in der Umgebung. */
  canOpenDefault: boolean
  /** Der Eintrag ist ein Ordner der Umgebung: „Terminal hier öffnen“ steht im Menü (terminal/46). Entscheidet der Hauptprozess. */
  folder?: boolean | undefined
  /** Die Datei ist HTML: „Im Studio öffnen“ steht im Menü (design-studio/08). Entscheidet der Hauptprozess. */
  imported?: boolean | undefined
  studio?: boolean | undefined
}

interface EntryMenuState extends EntryMenuOffer {
  host: HostInfo['id']
}

const canOpenBeside = (s: EntryMenuState): boolean => s.canOpenBeside && !s.inPane

export const entryMenuCommands = {
  // Was sich einfügen lässt und wohin, weiß die Oberfläche: Sie kennt das
  // Terminal und prüft beim Eintreffen der Wahl noch einmal.
  'entry-insert': {
    title: (m, s) => (s.insertTitle ? m.dialogs.entryMenu.insertInto(s.insertTitle) : m.dialogs.entryMenu.insert),
    enabled: (s) => s.canInsert
  },
  // Öffnet erst die Auswahl der Vorlagen, dann „Neue Session“: darum „…“.
  'entry-new-session': {
    title: (m, s) =>
      s.newSessionFiles > 1 ? m.dialogs.entryMenu.newSessionFiles(s.newSessionFiles) : m.dialogs.entryMenu.newSession,
    visible: (s) => s.newSession,
    enabled: (s) => s.canStartSession ?? true
  },
  'entry-import': { title: (m) => m.outsideImport.importHere, visible: (s) => !!s.folder },
  'entry-origin': { title: (m) => m.outsideImport.origin, visible: (s) => !!s.imported },
  // Eine HTML-Datei als Prototyp im Reiter „Studio“, angelegt beim ersten Mal (design-studio/08).
  'entry-studio': { title: (m) => m.dialogs.entryMenu.openInStudio, visible: (s) => !!s.studio },
  // Auch ohne Claude Code (Entscheidung 4).
  'entry-terminal-here': { title: (m) => m.dialogs.entryMenu.terminalHere, visible: (s) => !!s.folder },
  'entry-activate': { title: (m) => m.dialogs.entryMenu.activatePane, visible: (s) => !!s.inPane },
  // Liest die Datei der Vorschau sofort neu, ohne auf den nächsten Blick des Wächters zu warten.
  'entry-reload': { title: (m) => m.dialogs.entryMenu.reload, visible: (s) => !!s.reload },
  'entry-lock-pane': {
    title: (m, s) => (s.paneLocked ? m.environment.pane.unlock : m.environment.pane.lock),
    visible: (s) => s.paneLocked !== undefined
  },
  'entry-move-pane': {
    title: (m) => m.environment.pane.move.action,
    visible: (s) => s.paneLayout === 'free',
    enabled: (s) => !s.paneLocked
  },
  'entry-move-tab': {
    title: (m) => m.tabs.moveToTab,
    visible: (s) => !!s.paneTab,
    enabled: (s) => !s.paneLocked
  },
  'entry-balance-panes': {
    title: (m) => m.environment.pane.balance,
    visible: (s) => s.paneLayout !== undefined
  },
  // Ein fester Tab mit der Datei, nur im Explorer (app-rahmen/92, Entscheidung 5); steht sie schon in einem Feld,
  // gilt „Feld aktivieren“.
  'entry-new-tab': { title: (m) => m.tabs.openInNewTab, visible: canOpenBeside },
  // Der zweite Weg neben dem Ziehen an eine Randzone (U20): ein neues Feld neben dem aktiven (app-rahmen/38).
  'entry-beside': { title: (m) => m.dialogs.entryMenu.openBeside, enabled: canOpenBeside },
  'entry-below': { title: (m) => m.dialogs.entryMenu.openBelow, enabled: canOpenBeside },
  // Das Ziel eines Verweises nach außen öffnet die App nicht.
  'entry-open-default': { title: (m) => m.dialogs.entryMenu.openDefault, enabled: (s) => s.canOpenDefault },
  'entry-show-in-folder': { title: (m, s) => m.dialogs.entryMenu.showInFolder[s.host] },
  'entry-copy-path': { title: (m) => m.dialogs.entryMenu.copyPath },
  // Für die ganze Auswahl, falls der Eintrag dazugehört: Das weiß die Oberfläche (dateien/24).
  'entry-delete': { title: (m) => m.dialogs.entryMenu.delete, section: 'delete' }
} as const satisfies Group<string, EntryMenuState>

export type EntryMenuCommandId = keyof typeof entryMenuCommands
