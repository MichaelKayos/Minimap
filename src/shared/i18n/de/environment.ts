/** Texte: siehe ../index.ts. Abschnitt `environment`: Hauptansicht einer Umgebung. */
import type {
  Staging,
  UncommittedChange,
  WorktreeCommitReason,
  WorktreeDetailsReason
} from '../../git/worktree-details'
import type { WorktreeDiffReason } from '../../git/worktree-diff'
import type { TicketProgress } from '../../git/worktree-preselect'
import type { CheckoutOperation } from '../../git/checkout-status'
import type { HostApp } from '../../session'

const hostApps: Record<HostApp, string> = {
  desktop: 'in der Claude-Desktop-App',
  vscode: 'in VS Code'
}

const needsYou = (count: number): string => (count === 1 ? '1 braucht dich' : `${count} brauchen dich`)

export const environment = {
  common: {
    /** Status einer neuen Session, bis ihr Terminal das erste Bild zeigt. */
    starting: 'startet',
    /** Status einer neuen Session, deren Start scheiterte. */
    startFailed: 'gescheitert',
    newSession: 'Neue Session',
    untitled: 'Unbenannte Session'
  },
  /** Die Titelzeile jedes Fensters (app-rahmen/28). */
  titleBar: {
    /** ☰ öffnet das App-Menü; Alt allein ebenso. */
    menu: 'Menü',
    menuTitle: 'Menü (Alt)',
    /** Der Umschalter des Ordners (app-rahmen/29). */
    folder: {
      menu: 'Ordner',
      recent: 'Zuletzt geöffnet',
      openFolder: 'Ordner öffnen …',
      startPage: 'Startseite',
      branch: (name: string) => `Branch: ${name}`
    },
    /** Zurück und Vor zwischen den zuletzt gezeigten Ansichten (app-rahmen/30). */
    back: 'Zurück',
    forward: 'Vor',
    backTitle: (shortcut: string) => `Zurück (${shortcut})`,
    forwardTitle: (shortcut: string) => `Vor (${shortcut})`
  },
  app: {
    steps: {
      settings: 'Einstellungen laden',
      environment: 'Fenster zuordnen',
      recent: 'Zuletzt geöffnete Projekte laden',
      view: 'Projektansicht laden',
      shells: 'Terminals wiederherstellen',
      sessions: 'Sessions einlesen',
      workspace: 'Arbeitsbereich wiederherstellen',
      files: 'Dateibaum einlesen',
      waiting: 'Wartet',
      running: 'Läuft',
      done: 'Fertig',
      limited: 'Eingeschränkt',
      failed: 'Fehlgeschlagen',
      background: 'Im Hintergrund weiterladen'
    },
    opening: 'Minimap wird geöffnet …',
    loadingProject: (name: string) => `Projektansicht für „${name}“ wird geladen …`
  },
  /** Der Statusbereich unten rechts: was nach dem Start noch läuft (app-rahmen/32). */
  background: {
    claude: 'Claude Code wird geprüft …',
    overviews: 'Sessions werden geladen …',
    claudeUnavailable: 'Claude Code nicht verfügbar',
    claudeUnavailableTitle: 'Was fehlt und wie es sich beheben lässt',
    claudeFailed: 'Claude Code ist nicht verfügbar. Sessions lassen sich erst starten, wenn es bereit ist.',
    claudeReady: 'Claude Code ist bereit.',
    /** Ein Start, während Claude Code noch geprüft wird: Er wartet nicht, er geht nicht. */
    claudePending: 'Neue Sessions gehen, sobald Claude Code geprüft ist.'
  },
  view: {
    sessionsLayout: {
      label: 'Darstellung der Sessions',
      cards: 'Karten',
      table: 'Tabelle',
      allSessions: 'Alle Sessions',
      name: 'Name',
      status: 'Status',
      context: 'Kontext',
      activity: 'Letzte Aktivität',
      actions: 'Aktionen',
      noMatches: 'Keine Sessions mit diesem Status.',
      unknown: 'Unbekannt',
      sessionActions: (name: string) => `Aktionen für ${name}`,
      terminalAction: (action: string, name: string) => `${action}: ${name}`
    },
    startPage: 'Startseite',
    explorer: 'Explorer',
    switchFolder: 'Ordner wechseln',
    noneNeedsYou: 'Keine Session braucht dich gerade.',
    besideNeedsContent: 'Teilen geht, sobald eine Session oder Datei offen ist.',
    mainArea: 'Hauptbereich',
    itemDetail: 'Detailansicht',
    /** Eine Seite des Hauptbereichs, deren Code noch lädt (MainPages.vue, workflow-board/56). */
    pageLoading: 'Wird geladen …',
    backToGrid: 'Zurück zu den Sessions',
    grid: 'Sessions',
    /** Der Zurück-Knopf im Vollbild nennt sein Ziel, wenn es nicht das Raster ist. */
    backToBoard: (feature: string) => `Zurück zum Board ${feature}`,
    board: (feature: string) => `Board ${feature}`,
    backToFeatures: 'Zurück zum Feature Backlog',
    features: 'Feature Backlog',
    sessions: 'Sessions',
    ended: (count: number) => `Beendet (${count})`,
    archive: (count: number) => `Archiv (${count})`,
    /** Der Knopf vor „Beendet“, solange es eine gemerkte Anordnung gibt (app-rahmen/43). */
    openLayout: 'Workspace öffnen',
    layoutPanes: (count: number) => `· ${count} ${count === 1 ? 'Feld' : 'Felder'}`,
    openLayoutTitle: 'Den Workspace mit der gemerkten Anordnung öffnen',
    /** Auf der Kachel einer Session, die in der Anordnung steht. */
    inLayout: 'in der Anordnung',
    countsLabel: 'Sessions je Status',
    showAll: 'Alle zeigen',
    /** Die Zähler sind Filter (U6). */
    filterHint: 'Nur diese zeigen, noch einmal klicken für alle',
    /** Am Zähler „braucht dich“: dazu das Kürzel, das reihum zur nächsten führt. */
    filterHintNext: (shortcut: string) =>
      `Nur diese zeigen, noch einmal klicken für alle. Nächste, die dich braucht: ${shortcut}`,
    newSessionHint: (now: string, options: string) =>
      `Klick oder ${now} startet sofort, Alt+Klick oder ${options} öffnet die Optionen`,
    withOptions: 'Mit Optionen',
    loadFailed: (error: string) => `Die Sessions ließen sich nicht laden: ${error}`,
    loading: 'Sessions werden geladen …',
    /** Das Raster ohne Sessions: der nächste Schritt. */
    /** Leeres Raster: Überschrift und Satz unter „Neue Session“; „/bg“ steht im Satz als Code. */
    empty: 'Noch keine Sessions',
    emptyHint: 'Schickst du eine Session im Terminal mit /bg in den Hintergrund, erscheint sie hier von selbst.',
    operations: 'Session-Vorgänge',
    closeNotice: 'Schließen',
    stopped: 'Session beendet',
    stopFailed: 'Die Session ließ sich nicht beenden.',
    /** Tooltip am Git-Branch in der Statusleiste. */
    branch: (name: string) => `Branch: ${name}`,
    /** Zustand des Checkouts neben dem Branch (app-rahmen/48, ADR 0017). */
    checkout: {
      clean: 'sauber',
      changes: (count: number) => (count === 1 ? '1 Änderung' : `${count} Änderungen`),
      conflicts: (count: number) => (count === 1 ? '1 Konflikt' : `${count} Konflikte`),
      ahead: (count: number) => `${count} voraus`,
      behind: (count: number) => `${count} zurück`,
      operation: {
        rebase: 'Rebase läuft',
        merge: 'Merge läuft',
        'cherry-pick': 'Cherry-pick läuft',
        revert: 'Revert läuft',
        bisect: 'Bisect läuft'
      } satisfies Record<CheckoutOperation, string>
    }
  },
  sessionHeader: {
    status: 'Status',
    model: 'Modell',
    location: 'Ort',
    subagentCount: (count: number) => (count === 1 ? '1 Subagent' : `${count} Subagents`),
    takeOver: 'Übernehmen',
    stop: 'Beenden',
    closePane: 'Feld schließen'
  },
  /** Der Worktree einer Session auf Kachel und Kopfzeile (worktree-management/08), der Zustand als Wort (Q11). */
  worktree: {
    label: 'Worktree',
    states: {
      clean: 'sauber',
      dirty: 'offene Änderungen',
      ahead: (count: number) => (count === 1 ? '1 Commit voraus' : `${count} Commits voraus`),
      /** Das Ticket des Worktrees im Board: offen, in einer Prüfspalte oder geschlossen (worktree-management/28, Q46, Q52). */
      ticket: { open: 'Ticket offen', review: 'Ticket in Prüfung', done: 'Ticket erledigt' } satisfies Record<
        TicketProgress,
        string
      >,
      /** Die Basis ist seit der Abzweigung weitergelaufen: das eine Wort für den Abstand zu ihr (Q52). */
      behind: (count: number) => (count === 1 ? '1 Commit zurück' : `${count} Commits zurück`),
      merged: 'zusammengeführt',
      /** Commits voraus, deren Inhalt in der Basis steckt (worktree-management/17, Q37). */
      mergedSquash: 'zusammengeführt (Squash)',
      missing: 'fehlt',
      /** Eine fremde Sperre hält den Worktree (worktree-management/24); auch der Grund, warum Aufräumen und Entfernen gesperrt sind. */
      lockedElsewhere: 'fremd gesperrt',
      /** Die Vorbereitung lief nicht bis zum Ende (worktree-management/20); hinter dem Zustand. */
      unprepared: 'nicht vorbereitet',
      /** Noch nicht gelesen, oder Git sagte nichts Lesbares (worktree-management/28). */
      unknown: 'Zustand unbekannt',
      /**
       * Zusammengeführt, aber der Hauptordner steht nicht auf der Basis (worktree-management/18, Q39):
       * statt „Aufräumen“ gibt es dann „Worktree entfernen …“. `null`: Hauptordner ohne Branch.
       */
      mergedInto: (base: string) => `zusammengeführt in ${base}`,
      mainFolderOn: (branch: string | null) =>
        branch === null ? 'Hauptordner ohne Branch' : `Hauptordner auf ${branch}`,
      /** Der Hauptordner steht auf dem Branch, von dem so viele Worktrees abzweigen (worktree-management/31, Q52). */
      baseOf: (count: number) => (count === 1 ? 'Basis von 1 Worktree' : `Basis von ${count} Worktrees`)
    },
    /** Ort einer Session, deren Worktree aufgeräumt oder entfernt ist (worktree-management/11, Q18). */
    removed: 'Worktree entfernt',
    /** Die Ansicht eines Worktrees oder des Hauptordners in der Arbeitsfläche (worktree-management/09, Q28, Q29). */
    view: {
      ended: (count: number) => `${count} beendet`
    },
    /** Was im Worktree passiert ist, im Kopf und unter dem Raster seiner Ansicht (worktree-management/16). */
    details: {
      reading: 'Wird gelesen …',
      failed: { unknown: 'Worktree unbekannt', git: 'Git nicht lesbar' } satisfies Record<
        WorktreeDetailsReason,
        string
      >,
      unreadable: 'nicht lesbar',
      commits: 'Commits',
      files: 'Geänderte Dateien',
      uncommitted: 'Offene Änderungen',
      noCommits: 'Keine Commits',
      noChanges: 'Keine Änderungen',
      more: (count: number) => `und ${count} weitere`,
      changes: {
        added: 'neu',
        modified: 'geändert',
        deleted: 'gelöscht',
        renamed: 'umbenannt',
        untracked: 'nicht verfolgt',
        conflict: 'Konflikt'
      } satisfies Record<UncommittedChange, string>,
      /** Nur was vorgemerkt ist, bekommt ein Wort. */
      staging: { staged: 'vorgemerkt', partly: 'teils vorgemerkt' } satisfies Record<
        Exclude<Staging, 'unstaged'>,
        string
      >,
      /** Zwischen altem und neuem Pfad, vorgelesen statt des Pfeils. */
      renamedTo: 'nach',
      binary: 'binär',
      lines: (added: number, deleted: number) => `${added} hinzugefügt, ${deleted} entfernt`,
      openFailed: 'Die Datei ließ sich nicht öffnen.',
      filter: 'Dateien filtern',
      filterOf: (heading: string) => `${heading} filtern`,
      matches: (shown: number, total: number) => `${shown} von ${total}`,
      noMatches: 'Keine Treffer',
      diff: 'Diff',
      diffOf: (path: string) => `Diff von ${path}`,
      diffInCommit: (path: string, commit: string) => `Diff von ${path} in ${commit}`,
      /** Womit ein Diff verglichen wird; `hash` kurz. */
      commit: (hash: string) => `Commit ${hash}`,
      commitFailed: {
        unknown: 'Worktree unbekannt',
        unlisted: 'Nicht mehr in der Liste',
        git: 'Git nicht lesbar'
      } satisfies Record<WorktreeCommitReason, string>,
      openFile: 'Datei öffnen',
      /** Statt der Zeilen eines Diffs oder darunter, je ein Wort. */
      diffWords: { binary: 'Binärdatei', empty: 'Unverändert', truncated: 'Gekürzt' },
      diffFailed: {
        unknown: 'Worktree unbekannt',
        unlisted: 'Keine Änderung mehr',
        unreadable: 'Datei nicht lesbar',
        git: 'Git nicht lesbar'
      } satisfies Record<WorktreeDiffReason, string>
    }
  },
  tile: {
    open: 'Session öffnen',
    openNamed: (title: string) => `Session öffnen: ${title}`,
    status: 'Status',
    location: 'Ort',
    lastActivity: 'Letzte Aktivität',
    otherWindow: 'In einem anderen Fenster offen.',
    /** Auf der Terminal-Fläche, wenn das Anhängen vor dem ersten Bild scheitert. */
    connectFailed: 'Verbinden gescheitert',
    runsInHostApp: (hostApp: HostApp) => `Läuft ${hostApps[hostApp]}. Hier nur zum Lesen.`,
    /** Auf der Kachel einer Session im Terminal. Wie sie live erscheint, sagt der Hinweis über dem Raster einmal. */
    inTerminal: 'Läuft in einem Terminal.',
    noHistory: 'Kein Verlauf vorhanden.'
  },
  switcher: {
    label: 'Session-Wechsel',
    title: 'Session wechseln',
    sessions: 'Sessions',
    unknown: 'unbekannt',
    statusUnknown: 'Status unbekannt',
    needsYou,
    summary: (count: number, waiting: number) =>
      `Session wechseln · ${count === 1 ? '1 aktive Session' : `${count} aktive Sessions`}` +
      (waiting ? ` · ${needsYou(waiting)}` : ''),
    activeCount: (count: number) => `${count} aktiv`,
    current: 'Aktuell',
    beside: 'Nebenan geöffnet',
    empty: 'Keine aktiven Sessions in diesem Ordner.'
  },
  picker: {
    title: 'Daneben öffnen',
    cancel: 'Abbrechen',
    close: 'Schließen',
    noneAvailable: 'Keine Session und kein Terminal zum Öffnen verfügbar.',
    create: 'Neu erstellen',
    alreadyOpen: 'schon offen',
    locationUnknown: 'Ort noch unbekannt',
    withReason: (title: string, reason: string) => `${title} (${reason})`,
    none: 'Keine Sessions oder Terminals vorhanden.',
    openLeft: 'Links öffnen',
    openTop: 'Oben öffnen',
    openRight: 'Rechts öffnen',
    openBottom: 'Unten öffnen',
    /** Die Seiten kurz auf den Knöpfen; die langen Formen oben sind ihr zugänglicher Name. */
    sides: 'Seite',
    left: 'Links',
    right: 'Rechts',
    top: 'Oben',
    bottom: 'Unten',
    intoTitle: 'In leerem Feld öffnen',
    openInto: 'In diesem Feld öffnen'
  },
  split: {
    beside: 'Daneben',
    openBeside: 'Session oder Terminal daneben öffnen',
    divider: 'Teiler zwischen den Feldern',
    /** Über der Randzone eines Feldes: wo das neue Feld entsteht. */
    zone: { left: 'Links öffnen', right: 'Rechts öffnen', top: 'Oben öffnen', bottom: 'Unten öffnen' },
    /** Über dem äußeren Rand des Hauptbereichs. */
    outer: {
      left: 'Ganz links öffnen, über die ganze Höhe',
      right: 'Ganz rechts öffnen, über die ganze Höhe',
      top: 'Ganz oben öffnen, über die ganze Breite',
      bottom: 'Ganz unten öffnen, über die ganze Breite'
    }
  },
  /** Ein Feld im Hauptbereich (app-rahmen/38, Begriff **Feld** in GLOSSARY.md). */
  pane: {
    balance: 'Felder gleichmäßig verteilen',
    move: {
      action: 'Feld verschieben …',
      title: 'Feld verschieben',
      submit: 'Verschieben',
      target: 'Ziel',
      position: 'Position',
      outer: 'Workspace-Rand',
      field: (number: number) => `Feld ${number}`,
      edges: { left: 'Links', right: 'Rechts', top: 'Oben', bottom: 'Unten' }
    },
    empty: 'Leeres Feld',
    emptyFacts: 'Session oder Datei wählen',
    emptyQuestion: 'Was soll hier stehen?',
    unavailableFile: (path: string) => path + ' · nicht verfügbar',
    unavailableSession: 'Gespeicherte Session nicht verfügbar',
    unavailableTerminal: 'Gespeichertes Terminal nicht verfügbar',
    chooseSession: 'Session oder Terminal wählen',
    fill: 'Platz füllen',
    newSession: 'Neue Session',
    chooseFile: 'Datei wählen',
    starting: 'Neue Session startet …',
    startFailed: 'Die neue Session ließ sich nicht starten.',
    close: 'Feld schließen',
    lock: 'Feld sperren',
    unlock: 'Feld entsperren',
    more: 'Weitere Aktionen',
    menu: 'Aktionen des Feldes',
    rename: 'Umbenennen …',
    splitRight: 'Rechts teilen',
    splitDown: 'Unten teilen',
    workspace: 'Workspace',
    /** Ansage beim Wechsel des aktiven Feldes (app-rahmen/41); `status` ist das Wort, leer wenn es fehlt. */
    active: (number: number, count: number, title: string, status: string) =>
      `Feld ${number} von ${count}: ${title}${status ? `, ${status}` : ''}`,
    maximize: 'Vergrößern',
    restore: 'Anordnung wiederherstellen',
    handle: 'Feld verschieben: Kopfzeile auf den Rand eines anderen Feldes ziehen'
  },
  /** Eine Shell: ein Terminal ohne Claude (terminal/42, Begriff **Shell** in GLOSSARY.md). */
  shell: {
    newTerminal: 'Neues Terminal',
    agentOpen: 'Terminal offen',
    rename: 'Terminal umbenennen',
    name: 'Terminalname',
    /** Bis die Shell selbst einen Titel setzt (terminal/47): „Terminal“ und der Ordnername. */
    title: (folder: string) => (folder ? `Terminal · ${folder}` : 'Terminal'),
    open: 'offen',
    ended: 'beendet',
    connecting: 'Terminal wird verbunden',
    openNamed: (title: string) => `Terminal öffnen: ${title}`,
    /** Wie die Shell endete (terminal/43, Entscheidung 8): Code und Signal nur, wenn sie selbst endete. */
    endedCode: (code: number) => `beendet (Code ${code})`,
    endedSignal: (signal: number) => `beendet (Signal ${signal})`,
    stopped: 'von Minimap beendet',
    lost: 'Verbindung verloren',
    startFailed: 'Start gescheitert',
    /** Gleiche Titel von Shells: ab der zweiten mit Nummer, „Terminal · src (2)“ (terminal/47, Entscheidung 19). */
    numbered: (title: string, number: number) => `${title} (${number})`
  },
  /** Schließen und „Neu öffnen“ einer Shell (terminal/43). */
  shellClose: {
    close: 'Terminal schließen',
    reopen: 'Neu öffnen',
    /** Die Rückfrage, solange in der Shell ein Programm läuft (terminal/49); nur der Titel, kein Erklärsatz. */
    running: (command: string) => `„${command}“ läuft noch. Schließen?`,
    runningUnnamed: 'Ein Programm läuft noch. Schließen?',
    cancel: 'Abbrechen'
  },
  subagents: {
    label: 'Subagents',
    status: 'Subagent-Status',
    /** Die eingeklappten übrigen, wenn nicht alle fertig sind. */
    more: (count: number) => `${count} weitere`
  },
  terminal: {
    attachEnded: (code: number) => `„claude attach“ wurde beendet (Code ${code}).`,
    openFailed: (error: string) => `Öffnen nicht möglich: ${error}`,
    connectionLost: 'Die Terminalverbindung ist abgebrochen.',
    waitingForTurn: 'Wartet auf Verbindung …',
    reconnect: 'Neu verbinden',
    nothingToPaste: 'Nichts zum Einfügen: In der Zwischenablage liegen weder Text noch Bild noch Dateien.',
    /** Einmal je Fenster, nachdem der Prozess der Terminals abgestürzt war. */
    reconnected: 'Die Verbindung zu den Terminals war kurz weg. Minimap verbindet sie neu, die Sessions liefen weiter.',
    /** Im Raster, wenn das Terminal im Vollbild ohne Fehler endete. */
    endedHere: (title: string) =>
      `„${title}“: Das Terminal wurde getrennt oder die Session beendet. Darum zeigt Minimap wieder das Raster.`
  },
  stop: {
    blockedByHostApp: (hostApp: HostApp) => `Läuft ${hostApps[hostApp]}, dort beenden`,
    takeOverFirst: 'Erst übernehmen, dann beenden'
  },
  /**
   * Rechtsklick auf eine Kachel: Die Einträge heißen wie im Session-Baum
   * (`sidebar.menu`); das native Menü hat keinen Tooltip, darum steht der Grund im Eintrag.
   */
  sessionMenu: {
    renameBlocked: (reason: string) => `Umbenennen: ${reason}`
  }
}

export type EnvironmentMessages = typeof environment
