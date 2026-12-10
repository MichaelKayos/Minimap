/** Texte: siehe ../index.ts. Abschnitt `workflow`: Features, Board und Ticket-Details. */
import type { TemplateEntry, TemplateOrigin } from '../../workflow/templates'
import type { SessionPhase } from '../../workflow/board'
import type { RootProblem } from '../../workflow/model'

const tickets = (count: number): string => (count === 1 ? '1 Ticket' : `${count} Tickets`)

const rootProblems: Record<RootProblem, string> = {
  invalid: 'Der Pfad ist ungültig. Erlaubt ist ein relativer Pfad im Ordner, etwa .scratch oder docs/features.',
  outside: 'Der Pfad führt aus dem Ordner hinaus.',
  missing: 'Den Ordner gibt es nicht.',
  'not-folder': 'Der Pfad ist eine Datei, kein Ordner.',
  unreadable: 'Der Ordner lässt sich nicht lesen.'
}

export const workflow = {
  defaultColumns: {
    inbox: 'Eingang',
    clarify: 'Klären',
    ready: 'Bereit',
    build: 'Bauen',
    verify: 'Nachprüfen',
    closed: 'Geschlossen'
  },
  types: {
    task: 'Bau-Ticket',
    bug: 'Bug',
    research: 'Recherche',
    prototype: 'Prototyp',
    grilling: 'Klärung',
    review: 'Nachprüfung'
  } as Record<string, string>,
  // Stufen-Töne der Spalten. Gelb, Blau und Grün gehören dem Status einer Session.
  colors: {
    slate: 'Schiefer',
    violet: 'Violett',
    teal: 'Petrol',
    orchid: 'Orchidee',
    moss: 'Moos',
    stone: 'Stein'
  },
  features: {
    title: 'Feature Backlog',
    open: 'Feature Backlog',
    openHint: 'Features und Tickets dieses Ordners',
    back: 'Sessions',
    newFeature: 'Neues Feature',
    configure: 'Workflow konfigurieren',
    count: (count: number) => (count === 1 ? '1 Feature' : `${count} Features`),
    openTickets: (count: number) => (count === 1 ? '1 offenes Ticket' : `${count} offene Tickets`),
    rootLabel: 'Basisordner',
    search: 'Features suchen',
    shown: (shown: number, all: number) => `${shown} von ${all === 1 ? '1 Feature' : `${all} Features`}`,
    noMatch: (query: string) => `Kein Feature passt zu „${query}“.`,
    empty: 'Keine Features in diesem Ordner.',
    emptyHint: (root: string) => `Ein Feature ist ein Ordner unter ${root}/ mit spec.md, map.md oder issues/.`,
    noTickets: 'Keine Tickets',
    loading: 'Features werden gelesen …',
    rootProblem: (root: string, problem: RootProblem) => `Basisordner ${root}: ${rootProblems[problem]}`,
    missingRootHint: '„Neues Feature“ legt ihn an.',
    unreadable: (paths: readonly string[]) =>
      paths.length === 1
        ? `Eine Datei ließ sich nicht lesen: ${paths[0]}`
        : `${paths.length} Dateien ließen sich nicht lesen: ${paths.join(', ')}`,
    unreadableHead: (count: number) =>
      count === 1 ? 'Eine Datei ließ sich nicht lesen:' : `${count} Dateien ließen sich nicht lesen:`,
    unreadableMore: (count: number) => `und ${count} weitere`,
    openFeature: (title: string) => `Board ${title} öffnen`,
    openSuffix: 'Board öffnen',
    configureLoading: 'Die Konfiguration wird noch gelesen …',
    searchShortcut: (shortcut: string) => `Suche: ${shortcut}`,
    showSunset: (count: number) => `Eingestellte zeigen (${count})`,
    sunsetBadge: 'Eingestellt',
    allSunset: 'Alle Features in diesem Ordner sind eingestellt.',
    /** Epics im Feature Backlog (workflow-board/49). */
    epics: {
      sectionTitle: 'Epics',
      sectionNote: 'Thematisch zusammengehörige Features. Ein Klick öffnet das Epic mit allen seinen Features.',
      looseTitle: 'Weitere Features',
      /** Die Überschrift eines Abschnitts als Schalter. */
      toggle: (title: string, open: boolean) => `${title} ${open ? 'einklappen' : 'ausklappen'}`,
      count: (count: number) => (count === 1 ? '1 Epic' : `${count} Epics`),
      noun: 'Epic',
      kind: (features: number) =>
        features ? `Epic · ${features === 1 ? '1 Feature' : `${features} Features`}` : 'Epic',
      unlisted: 'ohne Eintrag',
      unlistedNote: 'Titel und Beschreibung fehlen in workflow.json. Öffnen, um es einzutragen.',
      unlistedPage: (features: number) =>
        `Dieses Epic steht in epic: von ${features === 1 ? '1 Feature' : `${features} Features`}, aber nicht in workflow.json.`,
      noFeatures: 'Noch keine Features',
      allSunset: 'Alle Features eingestellt',
      openSuffix: 'Epic öffnen',
      needsYou: 'braucht dich:',
      running: 'läuft:',
      more: (count: number) => `+${count}`,
      inEpic: 'in',
      searchAll: 'Features und Epics suchen',
      searchEpic: 'Features in diesem Epic suchen',
      hits: (epics: number, features: number) =>
        `${epics + features} Treffer: ${epics === 1 ? '1 Epic' : `${epics} Epics`}, ${features === 1 ? '1 Feature' : `${features} Features`}`,
      noMatchAny: (query: string) => `Kein Epic und kein Feature passt zu „${query}“.`,
      shownInEpic: (shown: number) => (shown === 1 ? '1 Treffer in diesem Epic' : `${shown} Treffer in diesem Epic`),
      noMatchInEpic: (query: string) => `Kein Feature in diesem Epic passt zu „${query}“.`,
      pageEmpty: 'Noch keine Features in diesem Epic.',
      pageAllSunset: 'Alle Features dieses Epics sind eingestellt. „Eingestellte zeigen“ blendet sie ein.',
      needsLine: (count: number) => (count === 1 ? '1 Feature braucht dich:' : `${count} Features brauchen dich:`),
      /** Aktionen am Epic (workflow-board/50). */
      newEpic: 'Neues Epic',
      assign: 'Features zuordnen …',
      assignExisting: 'Bestehende Features zuordnen …',
      register: 'Eintragen …',
      editLabel: 'Epic bearbeiten',
      /** Das ⋯-Menü der Epic-Karte. */
      menu: {
        label: (title: string) => `Aktionen für Epic ${title}`,
        open: 'Öffnen',
        startSession: 'Neue Session in diesem Epic',
        newFeature: 'Neues Feature darin …',
        assign: 'Features zuordnen …',
        edit: 'Epic bearbeiten …',
        delete: 'Epic löschen …',
        register: 'Eintragen …'
      }
    },
    /** Das Rechtsklick-Menü einer Zeile der Übersicht. */
    menu: {
      label: (title: string) => `Aktionen für ${title}`,
      open: 'Board öffnen',
      startSession: 'Neue Session in diesem Feature',
      edit: 'Feature bearbeiten …',
      epic: 'Epic …',
      removeFromEpic: 'Aus Epic entfernen',
      sunset: 'Das Feature ist eingestellt.'
    }
  },
  counts: {
    open: 'offen',
    blocked: 'blockiert',
    closed: 'geschlossen',
    // „6 offen, davon 2 blockiert“: Blockierte zählen zu den offenen.
    blockedOf: (part: 'lead' | 'trail'): string => (part === 'lead' ? ', davon' : ''),
    withSession: 'mit laufender oder wartender Session',
    archived: 'archiviert',
    label: 'Tickets je Zustand'
  },
  board: {
    back: 'Feature Backlog',
    backTitle: 'Zurück zum Feature Backlog',
    backToEpic: (title: string) => `Zurück ins Epic „${title}“`,
    newTicket: 'Neues Ticket',
    newBug: 'Neuer Bug',
    search: 'Tickets suchen',
    openOnly: 'Nur offene',
    layout: 'Ansicht',
    layoutBoard: 'Board',
    layoutList: 'Liste',
    listLabel: 'Tickets als Liste',
    listNumber: 'Nr.',
    listTitle: 'Titel',
    listType: 'Typ',
    listColumn: 'Spalte',
    listState: 'Stand',
    // Board und Liste: Hinweise auf Karten und Zeilen, leere Zustände.
    hintReferences: (count: number) => (count === 1 ? '1 Dateireferenz' : `${count} Dateireferenzen`),
    hintCriteria: (checked: number, all: number) => `${checked} von ${all} Abnahmekriterien geprüft`,
    hintSessions: (count: number) => (count === 1 ? '1 verknüpfte Session' : `${count} verknüpfte Sessions`),
    noMatch: 'Kein Ticket passt zu Suche und Filter.',
    dropHere: 'Hier ablegen',
    shown: (shown: number, all: number) => `${shown} von ${tickets(all)}`,
    closedHidden: (count: number) => `${count} geschlossen ausgeblendet`,
    empty: 'Dieses Feature hat noch keine Tickets.',
    gone: 'Dieses Feature gibt es nicht mehr.',
    columns: 'Workflow-Spalten',
    noCards: 'Keine Tickets',
    blocked: (labels: readonly string[]) => `Blockiert · ${labels.join(', ')}`,
    resolved: 'resolved',
    noStatus: 'ohne Status',
    startSession: (id: string) => `Session für ${id} starten`,
    openSession: (id: string) => `Session zu ${id} öffnen`,
    moved: (id: string, column: string) => `${id} ist jetzt in „${column}“.`,
    dragHint:
      'Karten lassen sich zwischen Spalten ziehen. Mit der Tastatur: Alt+← und Alt+→ auf dem Titel einer Karte.',
    showArchived: 'Archiv zeigen',
    archiveColumn: 'Archiv',
    archived: 'archiviert',
    sunsetFeature: 'Feature einstellen',
    sunsetNotice: (reason: string) =>
      reason ? `Dieses Feature ist eingestellt: ${reason}` : 'Dieses Feature ist eingestellt.',
    sunsetHint: 'Neue Tickets, Verschieben und Sessions gehen hier nicht.',
    editFeature: 'Bearbeiten',
    sessionName: (feature: string, time: string) => `${feature} · Test ${time}`,
    sessionFailed: (message: string) => `Die Session ließ sich nicht starten: ${message}`,
    revive: 'Wiederbeleben',
    closeNotice: 'Ausblenden',
    revived: 'Das Feature ist wieder aktiv. Tickets mit wontfix bleiben, wie sie sind.',
    revivedRestored: (count: number) =>
      count === 0
        ? 'Das Feature ist wieder aktiv.'
        : `Das Feature ist wieder aktiv, ${count === 1 ? '1 Ticket hat' : `${count} Tickets haben`} den vorigen Status zurück.`,
    // Kopf, Karten und Liste nach der Überarbeitung (Ticket 35).
    blockedWord: 'Blockiert',
    editFeatureLabel: 'Feature bearbeiten',
    moreNew: 'Weitere: Neuer Bug',
    shortcut: (label: string, key: string) => `${label} (Taste ${key})`,
    openShort: 'Öffnen',
    dropHint: 'Karten hierher ziehen',
    moveEdge: (id: string) => `${id} lässt sich in diese Richtung nicht weiter verschieben.`,
    /** Alt+← und Alt+→ auf einer Karte; nur als Titel im Befehls-Register (technik/140). */
    moveBack: 'Ticket eine Spalte zurück',
    moveForward: 'Ticket eine Spalte weiter',
    moveRefused: (id: string, reason: string) => `${id}: ${reason}`,
    resetFilters: 'Filter zurücksetzen',
    emptyHint: (column: string) => `Neue Tickets und Bugs landen in „${column}“.`,
    firstTicket: 'Erstes Ticket anlegen',
    showInExplorer: 'Im Explorer zeigen',
    attentionFilter: 'Nur diese Karten zeigen; noch einmal klicken zeigt wieder alle.',
    listMove: (id: string) => `Spalte von ${id}`,
    blockerOpen: (id: string) => `Ticket ${id} öffnen`,
    columnInfo: (title: string) => `Was „${title}“ bedeutet`,
    columnStatuses: (list: string) => `Status hier: ${list}.`,
    columnFallback: 'Auch Tickets ohne bekannten Status.',
    columnTarget: 'Ein Start zum Umsetzen schiebt das Ticket hierher.',
    columnClosed: 'Erledigte Tickets. Hierher kommt ein Ticket nur über „Ticket schließen“.',
    columnSession: (actions: string) => `Eine Session hier: ${actions}.`
  },
  ticket: {
    label: 'Ticket-Details',
    close: 'Details ausblenden (Esc)',
    openFile: (path: string) => `Ticketdatei öffnen: ${path}`,
    openAsFile: 'Als Datei öffnen',
    column: 'Workflow-Spalte',
    fromStage: 'Spalte im Ticket festgelegt (stage)',
    fromStatus: 'Spalte folgt dem Status des Tickets',
    /** Ungeklärt oder wartet auf Angaben: Die Spalte folgt dem Status (workflow-board/44). */
    columnByStatus: 'Folgt dem Status. Ändere den Status, um das Ticket zu verschieben.',
    status: 'Status',
    noStatus: 'keiner',
    blockedBy: 'Blockiert durch',
    missingTicket: (label: string) => `${label} · Ticket fehlt`,
    references: 'Dateireferenzen',
    referenceCount: (count: number) => (count === 1 ? '1 verknüpft' : `${count} verknüpft`),
    dropHere: 'Datei aus dem Explorer hierher ziehen',
    dropNow: 'Loslassen, um die Datei zu verknüpfen',
    chooseFile: 'Datei auswählen',
    enterPath: 'Pfad eingeben',
    enterPathToggle: 'Pfad eingeben …',
    pathLabel: 'Pfad im Ordner',
    add: 'Hinzufügen',
    openReference: (path: string) => `${path} in der Vorschau öffnen`,
    removeReference: (path: string) => `Dateireferenz ${path} entfernen`,
    missingFile: 'fehlt',
    alreadyLinked: 'Diese Datei ist bereits verknüpft.',
    linked: 'Datei zum Ticket hinzugefügt.',
    unlinked: 'Dateireferenz entfernt.',
    outside: 'Der Pfad liegt nicht in diesem Ordner.',
    unsupported: 'Diesen Dateinamen kann Minimap nicht verknüpfen: Er enthält ein Zeichen, das Windows nicht erlaubt.',
    saving: 'Das Ticket wird gerade gespeichert. Bitte einen Moment warten.',
    folderNotFile: 'Nur Dateien lassen sich verknüpfen.',
    criteria: 'Abnahmekriterien',
    criteriaCount: (checked: number, all: number) => `${checked} von ${all} geprüft`,
    addCriterion: 'Kriterium hinzufügen',
    newCriterion: 'Neues Kriterium',
    removeCriterion: (label: string) => `Kriterium „${label}“ entfernen`,
    sessions: 'Sessions',
    sessionUnknownLocation: 'Wo diese Session läuft, ist nicht bekannt; sie lässt sich darum nicht öffnen.',
    noSessions: 'keine',
    unknownSession: (id: string) => `Session ${id.slice(0, 8)} (nicht mehr in der Liste)`,
    resolve: 'Ticket schließen …',
    archive: 'Archivieren',
    archiveDialog: {
      title: (id: string) => `${id} archivieren?`,
      text: (id: string) =>
        `${id} ist noch offen. Archivieren blendet es aus Board und Zählern aus; Wiederherstellen geht jederzeit.`,
      confirm: 'Archivieren'
    },
    resolveDialog: {
      title: (id: string) => `${id} schließen?`,
      text: 'Setzt den Status auf resolved. Danach ist das Ticket nur noch lesbar; „Wieder öffnen“ holt den vorigen Status zurück.',
      confirm: 'Schließen'
    },
    archived: (id: string) => `${id} ist archiviert.`,
    archivedNotice: (previous: string) => (previous ? `Archiviert · vorher ${previous}` : 'Archiviert'),
    restore: 'Wiederherstellen',
    restored: (id: string) => `${id} ist wiederhergestellt.`,
    resolveHint: {
      criteria: 'Schließen geht, wenn alle Abnahmekriterien geprüft sind.',
      blocked: 'Schließen geht, wenn alle Abhängigkeiten aufgelöst sind.',
      closed: 'Das Ticket ist geschlossen.'
    },
    resolved: (id: string) => `${id} geschlossen.`,
    startSession: 'Session starten',
    gone: 'Das Ticket gibt es nicht mehr. Es wurde vermutlich verschoben oder gelöscht.',
    conflict:
      'Die Datei wurde inzwischen geändert. Minimap hat nichts geschrieben und zeigt jetzt den aktuellen Stand.',
    reapply: 'Änderung erneut anwenden',
    discard: 'Verwerfen',
    refused: {
      triage:
        'Erst triagieren: Ein ungeklärtes Ticket steht in der Spalte seines Status. Ändere den Status, um es zu verschieben.',
      blocked: 'Abgelehnt: Das Ticket hat offene Abhängigkeiten.',
      criteria: 'Abgelehnt: Nicht alle Abnahmekriterien sind geprüft.',
      closed: 'Abgelehnt: Das Ticket ist geschlossen.',
      column: 'Abgelehnt: In diese Spalte kann das Ticket nicht.',
      outside: 'Abgelehnt: Der Pfad liegt außerhalb des Ordners.',
      unsupported: 'Abgelehnt: Der Dateiname enthält ein Zeichen, das Windows nicht erlaubt.',
      gone: 'Abgelehnt: Dieses Kriterium steht nicht mehr in der Datei.',
      limit: 'Abgelehnt: Das Ticket hat schon die größte Zahl an Dateireferenzen.',
      sunset: 'Abgelehnt: Das Feature ist eingestellt. Der Status bleibt.'
    },
    writeFailed: (message: string) => `Speichern gescheitert: ${message}`,
    linkFailed: 'Die Session läuft, aber die Verknüpfung mit dem Ticket ist gescheitert.',
    retryLink: 'Erneut verknüpfen'
  },
  // Ticket-Details: Hinweis „nur lesen“ oben im Panel.
  ticketDetails: {
    readOnly: 'Nur lesen',
    readOnlyReason: {
      archived: 'archiviert',
      sunset: 'Feature eingestellt',
      closed: 'geschlossen'
    },
    saving: 'Speichert …',
    openSession: 'Session öffnen',
    dismiss: 'Hinweis ausblenden',
    viewFile: 'Datei ansehen',
    removedCriterion: (label: string) => `Kriterium „${label}“ entfernt.`,
    removedReference: (path: string) => `Verknüpfung mit ${path} entfernt.`,
    discardLink: 'Nicht mehr verknüpfen'
  },
  newTicket: {
    title: 'Neues Ticket',
    name: 'Titel',
    type: 'Typ',
    description: 'Beschreibung',
    optional: 'optional',
    result: 'Wird angelegt',
    // Ein Satz zum gewählten Typ, damit „Bau-Ticket“ nicht erklärt werden muss.
    typeHints: {
      task: 'Etwas bauen oder ändern, mit Abnahmekriterien.',
      research: 'Ein Agent liest Primärquellen, das Ergebnis kommt nach research/.',
      prototype: 'Ein Wegwerf-Prototyp beantwortet eine Frage.',
      grilling: 'Eine Session befragt dich, bis die Entscheidung steht.',
      review: 'Fertige Arbeit prüfen; Befunde werden neue Tickets.'
    } as Record<string, string>,
    hint: (column: string) => `Bekommt die nächste Nummer, Status needs-triage, Spalte „${column}“.`,
    create: 'Ticket anlegen',
    busy: 'Wird angelegt …',
    missing: (fields: readonly string[]) => `Noch leer: ${fields.join(', ')}`,
    invalidTitle: 'Aus diesem Titel entsteht kein gültiger Dateiname. Lass Sonderzeichen weg.',
    created: (path: string) => `Ticket ${path} angelegt.`,
    startSession: 'Danach gleich eine Session am Ticket starten',
    sessionFailed: (message: string) => `Das Ticket ist angelegt, die Session ließ sich aber nicht starten: ${message}`
  },
  newBug: {
    title: 'Neuer Bug',
    actual: 'Was passiert',
    expected: 'Was passieren sollte',
    steps: 'Schritte zum Nachstellen',
    stepsPlaceholder: '1. …\n2. …',
    hint: (column: string) =>
      `Bekommt die nächste Nummer, Status needs-triage, Spalte „${column}“, dazu Kriterien für die Behebung.`,
    create: 'Bug anlegen',
    created: (path: string) => `Bug ${path} angelegt.`
  },
  /** Epics anlegen, bearbeiten, löschen und Features zuordnen (workflow-board/50). */
  epic: {
    /** Das Feld „Epic“ in „Neues Feature“ und „Feature bearbeiten“. */
    field: {
      label: 'Epic',
      none: 'Kein Epic',
      newEpic: 'Neues Epic …',
      unlisted: (id: string) => `${id} (nicht eingetragen)`,
      newTitle: 'Titel des neuen Epics',
      newDescription: 'Beschreibung',
      idFixed: (id: string) => `ID: ${id} (bleibt fest)`,
      idHint: 'Die ID entsteht aus dem Titel und bleibt danach fest.',
      titleMissing: 'Das neue Epic braucht einen Titel.'
    },
    newEpic: {
      title: 'Neues Epic',
      name: 'Titel',
      namePlaceholder: 'z. B. Farm und Wirtschaft',
      description: 'Beschreibung',
      descriptionPlaceholder: 'Ein Satz: was die Features darin verbindet.',
      id: 'ID',
      idHint: 'Entsteht aus dem Titel und bleibt danach fest, auch wenn du den Titel änderst.',
      storedIn:
        'Gespeichert in den Einstellungen des Workflows unter epics (.minimap/workflow.json, wenn es sie gibt). Danach öffnet sich das Epic, und du kannst Features zuordnen.',
      create: 'Anlegen',
      busy: 'Wird gespeichert …',
      created: (title: string) => `Epic ${title} angelegt. Ordne Features zu oder lege eines darin an.`
    },
    register: {
      title: (id: string) => `Epic „${id}“ eintragen`,
      idHint: 'Die ID kommt aus den spec.md der Features und bleibt.',
      submit: 'Eintragen',
      registered: (title: string) => `Epic ${title} eingetragen.`
    },
    edit: {
      title: 'Epic bearbeiten',
      idHint: 'Bleibt fest. Ein neuer Titel ändert keine spec.md.',
      save: 'Speichern',
      unchanged: 'Nichts geändert.',
      saved: 'Epic gespeichert.',
      delete: 'Epic löschen …'
    },
    delete: {
      title: (title: string) => `Epic „${title}“ löschen?`,
      question: (count: number) =>
        `${count === 1 ? '1 Feature kommt' : `${count} Features kommen`} zurück in die Übersicht, ihre Tickets bleiben unverändert.`,
      questionEmpty: 'Das Epic hat keine Features. Nur sein Eintrag in den Einstellungen wird entfernt.',
      detail: (id: string) =>
        `Aus diesen spec.md wird nur die Zeile epic: "${id}" entfernt, aus den Einstellungen der Eintrag des Epics.`,
      confirm: 'Epic löschen',
      busy: 'Wird gelöscht …',
      deleted: (title: string, count: number) =>
        count
          ? `Epic ${title} gelöscht. ${count === 1 ? '1 Feature steht' : `${count} Features stehen`} wieder direkt in der Übersicht.`
          : `Epic ${title} gelöscht.`,
      /** Der Eintrag ist weg, aber `epic:` blieb in diesen Features stehen. */
      partial: (title: string, features: readonly string[]) =>
        `Epic ${title} gelöscht, aber bei ${features.join(', ')} blieb epic: in der spec.md stehen: Sie hat sich inzwischen geändert oder ließ sich nicht schreiben. ${features.length === 1 ? 'Das Feature erscheint' : 'Die Features erscheinen'} unter der ID des Epics, mit Hinweis.`
    },
    /** „Epic …“ an einer Feature-Karte. */
    pick: {
      title: (feature: string) => `Epic für „${feature}“`,
      group: 'Epic',
      noneHint: 'Das Feature steht direkt in der Übersicht.',
      features: (count: number) => (count === 1 ? '1 Feature' : `${count} Features`),
      newHint: 'Titel und Beschreibung hier eingeben.',
      current: 'aktuell',
      submit: 'Zuordnen',
      busy: 'Wird gespeichert …',
      assigned: (feature: string, epic: string) => `${feature} gehört jetzt zu ${epic}.`,
      removed: (feature: string) => `${feature} steht wieder direkt in der Übersicht.`
    },
    /** „Features zuordnen“: Mehrfachauswahl mit Suche (Entscheidung 21). */
    assign: {
      title: (epic: string) => `Features in „${epic}“`,
      search: (count: number) => `${count} Features durchsuchen`,
      searchLabel: 'Features durchsuchen',
      list: 'Features zum Zuordnen',
      withoutEpic: 'Ohne Epic',
      inEpic: (title: string) => `In ${title}`,
      switchHint: 'wechseln von dort',
      selected: (count: number) => `${count} ausgewählt`,
      onlyOne: 'Ein Feature liegt in höchstens einem Epic.',
      noMatch: 'Kein Feature passt.',
      none: 'Es gibt keine anderen Features.',
      submit: 'Zuordnen',
      busy: 'Wird gespeichert …',
      assigned: (count: number, epic: string) =>
        `${count === 1 ? '1 Feature' : `${count} Features`} in ${epic} zugeordnet.`
    },
    /** Hinweise nach dem Schreiben. */
    notReady: 'Die Einstellungen werden noch gelesen.',
    invalid: 'Der Basisordner der Einstellungen ist nicht mehr gültig. Prüfe „Workflow konfigurieren“.',
    tooMany: 'Mehr Epics sind nicht möglich.',
    gone: 'Das Epic gibt es nicht mehr.',
    invalidId: (id: string) =>
      `„${id}“ ist keine gültige Epic-ID (Kleinbuchstaben, Ziffern, - und _, höchstens 40 Zeichen). Ändere epic: in den spec.md der Features.`,
    /** Features, deren spec.md nicht geschrieben wurde. */
    notSaved: (features: readonly string[]) =>
      `Bei ${features.join(', ')} blieb die spec.md unverändert: Sie hat sich inzwischen geändert oder ließ sich nicht schreiben.`
  },
  newFeature: {
    title: 'Neues Feature',
    name: 'Name',
    slug: 'Ordnername',
    slugHint: 'Kleinbuchstaben, Ziffern und Bindestriche',
    description: 'Beschreibung',
    result: 'Wird angelegt',
    hint: 'Legt den Ordner mit spec.md (Name und Beschreibung) und issues/ an. Vorhandene Ordner bleiben unverändert.',
    startSession: 'Gleich eine Session starten',
    startSessionHint:
      'Legt das Ticket „Erstes Konzept“ an und startet daran eine Session, die dich nach dem Feature fragt.',
    hintWithSession:
      'Legt den Ordner mit spec.md (Name und Beschreibung), issues/ und dem Ticket „Erstes Konzept“ an und startet dazu eine Session, die dich nach dem Feature fragt. Vorhandene Ordner bleiben unverändert.',
    create: 'Feature anlegen',
    exists: 'Ein Eintrag mit diesem Ordnernamen existiert bereits. Er bleibt unverändert.',
    invalidName: 'Der Ordnername ist ungültig.',
    reserved: 'Windows reserviert diesen Ordnernamen.',
    invalidRoot: 'Der Basisordner aus der Konfiguration taugt nicht. Prüfe ihn unter „Workflow konfigurieren“.',
    partial: (created: readonly string[]) =>
      created.length
        ? `Teilweise angelegt: ${created.join(', ')}. Vorhandene Inhalte blieben unverändert.`
        : 'Nichts angelegt.',
    complete: 'Fehlendes ergänzen',
    sessionFailed: (message: string) => `Das Feature ist angelegt, die Session ließ sich aber nicht starten: ${message}`
  },
  config: {
    title: 'Workflow konfigurieren',
    // Reiter des Dialogs (session-templates/06).
    tabs: 'Bereiche',
    tabWorkflow: 'Workflow',
    tabTemplates: 'Vorlagen',
    intro: (folder: string) => (folder ? `Gilt für den Ordner ${folder}.` : 'Gilt für diesen Ordner.'),
    folder: 'Basisordner',
    root: 'Pfad im Ordner',
    rootHint: 'Relativer Pfad im Ordner, etwa .scratch oder docs/features.',
    rootOk: 'Ordner gefunden.',
    columns: 'Spalten und Reihenfolge',
    columnName: (position: number) => `Name der Spalte ${position}`,
    columnColor: (position: number) => `Farbe der Spalte ${position}`,
    left: (title: string) => `${title} nach links`,
    right: (title: string) => `${title} nach rechts`,
    remove: (title: string) => `${title} entfernen`,
    removeBlocked: (title: string) => `${title} enthält Tickets mit stage oder wird gebraucht`,
    // Warum eine Spalte bleiben muss: sichtbar an der Zeile und am Knopf.
    keepReason: {
      closed: 'Abschlussspalte',
      used: 'hat Tickets',
      minimum: 'mindestens zwei Spalten'
    },
    keepReasonLong: {
      closed: (title: string) => `${title} bleibt: Hier stehen die geschlossenen Tickets.`,
      used: (title: string) => `${title} bleibt: Offene Tickets stehen per stage in dieser Spalte.`,
      minimum: (title: string) => `${title} bleibt: Ein Board braucht mindestens zwei Spalten.`
    },
    colorButton: (position: number, color: string) => `Farbe der Spalte ${position}: ${color}`,
    addColumn: 'Spalte hinzufügen',
    newColumn: 'Neue Spalte',
    mapping: 'Status-Zuordnung',
    fallback: 'Fehlender oder unbekannter Status',
    session: 'Session-Start',
    target: 'Vorgeschlagene Zielspalte',
    keepColumn: 'Spalte beibehalten',
    targetHint:
      'Gilt für Vorlagen ohne eigene Zielspalte. Die erste Nachricht einer Session steht in den Vorlagen (Reiter „Vorlagen“).',
    ticketSession: 'Bei „Neues Ticket“ gleich eine Session starten',
    ticketSessionHint:
      'Startet am neuen Ticket eine Session mit der Standard-Vorlage und verknüpft sie. Das ist die Vorgabe für den Haken im Dialog „Neues Ticket“; ohne entsteht nur die Datei.',
    featureSession: 'Bei „Neues Feature“ gleich eine Session starten',
    featureSessionHint:
      'Legt das Ticket „Erstes Konzept“ an und startet daran eine Session, die dich nach dem Feature fragt. Ohne Haken entstehen nur Ordner und Dateien.',
    cancel: 'Abbrechen',
    save: 'Speichern',
    saved: 'Workflow-Einstellungen gespeichert.',
    // Neugestaltung des Dialogs „Workflow konfigurieren“
    columnsHint:
      'Reihenfolge wie im Board, von links nach rechts. Die Kennung in Mono steht in den Tickets (`stage`) und bleibt beim Umbenennen gleich.',
    columnCount: (count: number, max: number) => `${count} von ${max} Spalten`,
    closedColumn: 'Geschlossen',
    mappingHint:
      'Ein Ticket steht in der Spalte, in die du es geschoben hast (`stage`), sonst in der Spalte seines Status. Geschlossene Tickets (`resolved`) stehen immer in der Abschlussspalte.',
    blockedRoot: 'Prüf den Basisordner, um zu speichern.',
    blockedTitle: 'Jede Spalte braucht einen Namen.',
    // Schließen mit ungespeicherten Änderungen: erst fragen.
    discardQuestion: 'Änderungen verwerfen?',
    keepEditing: 'Weiter bearbeiten',
    discard: 'Verwerfen'
  },
  editFeature: {
    title: 'Feature bearbeiten',
    name: 'Name',
    description: 'Beschreibung',
    folder: 'Ordner',
    hint: 'Gespeichert wird in spec.md. Der Ordner bleibt, damit Tickets, Sessions und Verweise darauf gültig bleiben.',
    save: 'Speichern',
    busy: 'Wird gespeichert …',
    unchanged: 'Nichts geändert.',
    saveFirst: 'Erst speichern oder verwerfen',
    sunsetState: (reason: string) => (reason ? `Eingestellt. Grund: ${reason}` : 'Eingestellt.'),
    saved: 'Feature gespeichert.',
    changed: 'spec.md hat sich inzwischen geändert. Speichern übernimmt deine Eingaben in den neuen Stand.',
    gone: 'Dieses Feature gibt es nicht mehr.',
    outside: 'Der Feature-Ordner liegt nicht im Ticket-Ordner.'
  },
  sunset: {
    title: 'Feature einstellen',
    reason: 'Grund',
    optional: 'optional',
    folder: 'Ordner',
    openTickets: (count: number) =>
      count === 0
        ? 'Es gibt keine offenen Tickets.'
        : `${count === 1 ? '1 offenes Ticket wird' : `${count} offene Tickets werden`} auf wontfix gesetzt, mit einem Vermerk unter „Comments“:`,
    more: (count: number) => `+${count} weitere`,
    // Ehrlich: Wiederbeleben kann die Tickets zurücksetzen, solange niemand sie seither geändert hat.
    hint: (count: number): string =>
      count === 0
        ? 'spec.md bekommt den Status sunset, der Ordner bleibt. Wiederbeleben geht jederzeit unter „Bearbeiten“.'
        : 'spec.md bekommt den Status sunset, der Ordner bleibt. Wiederbeleben unter „Bearbeiten“ kann die Tickets wieder öffnen, solange sie noch wontfix sind; ihr voriger Status steht im Vermerk.',
    retry: 'Erneut versuchen',
    reasonHint: 'Steht in spec.md und im Vermerk der Tickets.',
    busy: 'Wird eingestellt …',
    confirm: 'Feature einstellen',
    done: (count: number) =>
      count === 0
        ? 'Das Feature ist eingestellt.'
        : `Das Feature ist eingestellt, ${count === 1 ? '1 Ticket ist' : `${count} Tickets sind`} jetzt wontfix.`,
    failed: (message: string, count: number) =>
      `Einstellen ist gescheitert: ${message.replace(/\.$/u, '')}. ${count === 1 ? '1 Ticket ist' : `${count} Tickets sind`} schon wontfix; spec.md ist unverändert.`,
    gone: 'Dieses Feature gibt es nicht mehr.',
    outside: 'Der Feature-Ordner liegt nicht im Ticket-Ordner.',
    newTicket: 'Das Feature ist eingestellt: Neue Tickets gehen hier nicht.'
  },
  /** Rückfrage am Start-Knopf, wenn am Ticket schon eine Session läuft (session-templates/11). */
  startQuestion: {
    title: (id: string) => `${id} hat schon eine laufende Session`,
    text: (session: string, status: string) =>
      `Die Session „${session}“${status ? ` (${status})` : ''} hängt an diesem Ticket und läuft noch. Zu ihr wechseln oder trotzdem eine neue starten?`,
    open: 'Zur Session wechseln',
    startNew: 'Trotzdem neue starten'
  },
  start: {
    preset: (id: string) => `Aus Ticket ${id}`,
    move: (column: string) => `Ticket nach „${column}“ verschieben`,
    alreadyLinked: 'Dieses Ticket hat bereits eine verknüpfte Session.',
    /** Untertitel im Dialog „Neue Session“: „Triagieren · #02“. */
    subtitle: (action: string, id: string) => `${action} · ${id}`
  },
  session: {
    ticket: (id: string, title: string) => `Ticket ${id}: ${title}`,
    openTicket: (id: string) => `Ticket ${id} im Board öffnen`,
    /** Tooltip des Ticket-Chips an Kachel und Kopf: Feature voll ausgeschrieben. */
    ticketIn: (feature: string, id: string, title: string) => `${feature} · Ticket ${id}: ${title}`,
    openTicketIn: (feature: string, id: string) => `Ticket ${id} aus ${feature} im Board öffnen`,
    /** Chip einer Session am Feature selbst (sessions/54). */
    featureOf: (feature: string) => `Feature ${feature}`,
    openFeature: (feature: string) => `Board von ${feature} öffnen`
  },
  // Phase: was eine Session mit dem Ticket tut (`sessionPhase`). Name des Starts und ein Satz dazu.
  phase: {
    action: {
      triage: 'Triagieren',
      clarify: 'Klären',
      human: 'Begleiten',
      build: 'Umsetzen',
      review: 'Nachprüfen'
    } satisfies Record<SessionPhase, string>,
    explain: {
      triage: 'Diese Session triagiert das Ticket und setzt es nicht um.',
      clarify: 'Diese Session fragt dich nach den fehlenden Angaben und setzt das Ticket nicht um.',
      human: 'Diese Session begleitet dich; umsetzen wirst du das Ticket selbst.',
      build: 'Diese Session setzt das Ticket um und prüft die Abnahmekriterien.',
      review: 'Diese Session prüft nach, was umgesetzt wurde, und schließt das Ticket oder gibt es zurück.'
    } satisfies Record<SessionPhase, string>
  },
  // Status als Wörter; der Tracker-Wert steht im Tooltip und in den Details.
  statusWords: {
    'needs-triage': 'ungeklärt',
    'needs-info': 'wartet auf Angaben',
    'ready-for-agent': 'bereit für Agent',
    'ready-for-human': 'für Menschen',
    claimed: 'in Arbeit',
    resolved: 'erledigt',
    wontfix: 'verworfen',
    archived: 'archiviert'
  } as Record<string, string>,
  statusMeanings: {
    'needs-triage': 'Ein Mensch muss das Ticket noch einschätzen.',
    'needs-info': 'Wartet auf weitere Angaben, bevor es weitergeht.',
    'ready-for-agent': 'Vollständig beschrieben, bereit für einen Agenten.',
    'ready-for-human': 'Muss ein Mensch umsetzen.',
    claimed: 'Jemand arbeitet gerade daran.',
    resolved: 'Fertig: alle Kriterien geprüft.',
    wontfix: 'Wird nicht umgesetzt.',
    archived: 'Archiviert: Niemand arbeitet daran.'
  } as Record<string, string>,
  /** Tooltip am Statuswort: Bedeutung und Tracker-Wert. */
  statusTitle: (meaning: string, token: string) => (meaning ? `${meaning} Status: ${token}` : `Status: ${token}`),
  /** Ein Status, den der Katalog nicht kennt, steht als Tracker-Wert da. */
  unknownStatus: (token: string) => token,
  // Warum ein Ticket nicht verschoben oder gestartet werden kann.
  moveRefusal: {
    closed: 'Geschlossene und archivierte Tickets bleiben, wo sie sind.',
    column: 'In diese Spalte kann das Ticket nicht.',
    triage: 'Erst triagieren'
  },
  moveRefusalHint: {
    triage: 'Ungeklärte Tickets stehen in der Spalte ihres Status, bis eine Triage ihn ändert.'
  },
  startRefusal: {
    closed: 'Das Ticket ist geschlossen.',
    archived: 'Das Ticket ist archiviert.',
    wontfix: 'Das Ticket wird nicht umgesetzt (wontfix).',
    blocked: 'Starten geht, wenn alle Abhängigkeiten aufgelöst sind.',
    sunset: 'Das Feature ist eingestellt.'
  },
  // Rückgängig nach dem Verschieben.
  undo: {
    action: 'Rückgängig',
    undone: (id: string, column: string) => `${id} ist wieder in „${column}“.`
  },
  // Ein geschlossenes Ticket wieder öffnen.
  reopen: {
    action: 'Wieder öffnen',
    hint: (previous: string) =>
      previous
        ? `Holt den Status vor dem Schließen zurück: ${previous}.`
        : 'Ohne gemerkten Status wird das Ticket needs-triage.',
    done: (id: string) => `${id} ist wieder offen.`
  },
  // Wiederbeleben: Tickets aus sunset_from zurücksetzen.
  restore: {
    option: (count: number) =>
      count === 1
        ? '1 Ticket, das beim Einstellen wontfix wurde, wieder öffnen'
        : `${count} Tickets, die beim Einstellen wontfix wurden, wieder öffnen`,
    hint: 'Gilt für Tickets, die beim Einstellen wontfix wurden und es noch sind.',
    none: 'Kein Ticket wurde beim Einstellen auf wontfix gesetzt.',
    confirm: 'Wiederbeleben',
    busy: 'Wird wiederbelebt …',
    failed: (message: string, count: number) =>
      `Wiederbeleben ist nur teilweise gelungen: ${message.replace(/\.$/u, '')}. Das Feature ist wieder aktiv, ${count === 1 ? '1 Ticket ist' : `${count} Tickets sind`} schon zurückgesetzt. Ein zweiter Versuch macht weiter.`
  },
  // Was dich braucht: Zähler für Features, Board und den Knopf „Features“.
  needsYou: {
    word: 'braucht dich',
    count: (count: number) => (count === 1 ? '1 braucht dich' : `${count} brauchen dich`),
    running: (count: number) => (count === 1 ? '1 läuft' : `${count} laufen`),
    featuresButton: (count: number) =>
      count === 1 ? 'Feature Backlog: 1 Ticket braucht dich' : `Feature Backlog: ${count} Tickets brauchen dich`,
    label: 'Sessions an Tickets'
  },
  // Eine nicht gespeicherte Änderung: was sie war und was man tun kann.
  change: {
    stage: (column: string) => `nach „${column}“ verschieben`,
    criterion: (label: string, checked: boolean) =>
      checked ? `Kriterium „${label}“ abhaken` : `Haken bei „${label}“ entfernen`,
    addCriterion: (label: string) => `Kriterium „${label}“ hinzufügen`,
    removeCriterion: (label: string) => `Kriterium „${label}“ entfernen`,
    resolve: 'Ticket schließen',
    reopen: 'Ticket wieder öffnen',
    archive: 'Ticket archivieren',
    restore: 'Ticket wiederherstellen',
    addReference: (path: string) => `${path} verknüpfen`,
    removeReference: (path: string) => `Verknüpfung mit ${path} entfernen`,
    linkSession: 'Session verknüpfen',
    unlinkSession: 'Verknüpfung lösen',
    status: (word: string) => `Status auf „${word}“ setzen`
  },
  pending: {
    conflict: (change: string) =>
      `Nicht gespeichert: ${change}. Die Datei wurde inzwischen geändert; Minimap hat nichts geschrieben und zeigt jetzt den aktuellen Stand.`,
    failed: (change: string, message: string) => `Nicht gespeichert: ${change}. ${message}`,
    reapply: 'Auf neuem Stand anwenden',
    retry: 'Erneut speichern',
    discard: 'Meine Änderung verwerfen',
    elsewhere: (id: string, change: string) => `Änderung an ${id} nicht gespeichert: ${change}.`,
    openTicket: 'Ticket öffnen'
  },
  // Vorlagen in „Workflow konfigurieren“.
  templates: {
    // Namen und Beschreibungen des eingebauten Satzes (Vorgabe); die Texte dazu stehen in workflow/builtin-templates.ts.
    builtin: {
      'neue-session': {
        name: 'Neue Session',
        description: 'Schlichte Session im Kontext des Features; wartet auf meinen Auftrag.'
      },
      grilling: { name: 'Grilling', description: 'Plan oder Idee mit /grilling hart hinterfragen.' },
      umsetzen: { name: 'Umsetzen', description: 'Ticket test-first mit /tdd umsetzen, danach in Nachprüfen.' },
      review: { name: 'Review', description: 'Umgesetztes Ticket mit /code-review prüfen.' },
      'bug-diagnose': { name: 'Bug-Diagnose', description: 'Bug nachstellen und mit /diagnosing-bugs eingrenzen.' },
      recherche: { name: 'Recherche', description: 'Frage mit /research an Primärquellen klären.' },
      'ticket-bearbeiten': {
        name: 'Ticket bearbeiten',
        description: 'Ticket lesen und nach Phase und Typ bearbeiten.'
      },
      'feature-klaeren': {
        name: 'Feature klären',
        description: 'Neues Feature mit mir klären, Spezifikation und erste Tickets schreiben.'
      },
      'feature-testen': { name: 'Feature testen', description: 'Ich teste das Feature und schicke, was mir auffällt.' },
      'neue-session-epic': {
        name: 'Neue Session',
        description: 'Schlichte Session im Kontext des Epics und seiner Features; wartet auf meinen Auftrag.'
      },
      'idee-zu-feature': {
        name: 'Idee zu Feature',
        description: 'Idee mit mir ausarbeiten, dann Feature mit Spezifikation und Tickets anlegen.'
      },
      'worktree-vorbereiten': {
        name: 'Worktree vorbereiten',
        description: 'Abhängigkeiten installieren, Build prüfen, dann auf den Auftrag warten.'
      },
      'grilling-ohne-ticket': {
        name: 'Grilling ohne Ticket',
        description: 'Frage oder Idee mit /grilling klären, bevor es ein Ticket gibt.'
      },
      'recherche-ohne-ticket': {
        name: 'Recherche ohne Ticket',
        description: 'Frage mit /research an Primärquellen klären, ohne Ticket.'
      }
    },
    // Split-Button und Auswahl der Vorlage an jedem Einstieg (session-templates/05).
    picker: {
      title: 'Session mit Vorlage starten',
      /** Der Knopf in den Dialogen „Neues Ticket“, „Neuer Bug“ und „Neues Feature“. */
      createWith: (name: string) => `Anlegen + ${name}`,
      /** Tooltip des Knopfs: was ein Klick startet. */
      startWith: (name: string) => `Session mit der Vorlage „${name}“ starten`,
      /** Zugänglicher Name des Knopfs an Karte und Zeile. */
      startTicket: (name: string, id: string) => `${name}: Session für ${id} starten`,
      choose: 'Vorlage wählen …',
      /** Worum es geht, unter dem Titel. */
      forTicket: (id: string, title: string) => `Für ${id} ${title}`,
      forFeature: (name: string) => `Im Feature „${name}“`,
      forNewTicket: 'Für das neue Ticket',
      forNewBug: 'Für den neuen Bug',
      forNewFeature: (name: string) => `Für das neue Feature „${name}“`,
      list: 'Vorlagen',
      origin: { repo: 'Repo', local: 'Lokal', builtin: 'Vorgabe' } satisfies Record<TemplateOrigin, string>,
      originHint: {
        repo: 'Liegt im Repository unter .minimap/templates/ und gilt für alle im Team.',
        local: 'Liegt nur auf diesem Rechner, im Benutzerdatenordner von Minimap.',
        builtin: 'Eingebaut; liegt noch nicht als Datei vor.'
      } satisfies Record<TemplateOrigin, string>,
      localPath: (file: string) => `(Benutzerdaten)/templates/${file}`,
      standard: 'Standard',
      prompt: 'Prompt',
      edited: 'Geändert',
      reset: 'Text zurücksetzen',
      moveTo: (column: string) => `Das Ticket wandert nach „${column}“.`,
      stays: 'Das Ticket bleibt in seiner Spalte.',
      start: 'Session starten',
      createAndStart: 'Anlegen und Session starten',
      /** Zweiter Knopf im Auswahldialog (session-templates/11): in den Dialog „Neue Session“ statt gleich starten. */
      withOptions: 'Mit Optionen…',
      /** Im Tooltip der Start-Knöpfe: Alt+Klick überspringt die Auswahl und öffnet „Neue Session“ mit der Standard-Vorlage. */
      altHint: 'Alt+Klick: mit Optionen',
      /** Derselbe Knopf in „Neues Ticket“, „Neuer Bug“ und „Neues Feature“: Angelegt wird zuerst. */
      createWithOptions: 'Anlegen, mit Optionen…',
      optionsHint:
        'Öffnet den Dialog „Neue Session“ mit diesem Prompt: Ordner, Worktree und Modell wählen, dann starten.',
      /** Titel der Auswahl für eine Session ohne Feature (Raster, Explorer). */
      sessionTitle: 'Neue Session mit Vorlage',
      /** Dort startet die Auswahl nicht, sondern öffnet „Neue Session“. */
      continue: 'Weiter',
      forFile: (path: string) => `Mit der Datei ${path}`,
      /** Mehrere markierte Dateien (session-templates/10). */
      forFiles: (count: number) => `Mit ${count} Dateien`,
      /** Erster Eintrag bei „Neue Session mit Datei…“. */
      none: 'Keine Vorlage',
      noneDescription: 'Nur die Datei im Prompt.',
      noneDescriptionFiles: 'Nur die Dateien im Prompt.'
    },
    // Reiter „Vorlagen“ in „Workflow konfigurieren“ (session-templates/06).
    manage: {
      intro:
        'Jede Vorlage ist eine Datei: im Repository unter .minimap/templates/ für alle, oder lokal nur für dich. Eine lokale gilt für dich an Stelle einer Repo-Vorlage gleicher ID.',
      list: 'Vorlagen',
      add: 'Neue Vorlage',
      newName: 'Neue Vorlage',
      shadowed: 'von lokaler Vorlage überschrieben',
      defaultFor: (entries: string) => `Standard für ${entries}`,
      offeredNowhere: 'nirgends angeboten',
      builtinOnly:
        'Noch keine Vorlage liegt als Datei vor; es gelten die eingebauten Vorgaben. Bearbeiten und Speichern legt eine davon als Datei an.',
      builtinRest: 'Vorgaben gelten nur noch für Einstiege, die keine Datei-Vorlage anbietet.',
      seed: 'Vorlagen anlegen …',
      seedQuestion: 'Wohin sollen die Vorgaben als Dateien?',
      seedRepo: 'Im Repository',
      seedLocal: 'Lokal',
      seedPlan: (where: string) => `So wird angelegt, in ${where}:`,
      seedCreate: 'wird angelegt',
      seedSkip: {
        exists: 'gibt es schon, bleibt',
        refused: 'abgelehnt: Ort oder Name taugt nicht',
        failed: 'gescheitert'
      },
      seedConfirm: 'Anlegen',
      seedCancel: 'Abbrechen',
      seedDone: (created: number, skipped: number) =>
        `${created === 1 ? '1 Vorlage angelegt' : `${created} Vorlagen angelegt`}${skipped ? `, ${skipped} ausgelassen` : ''}.`,
      seedFailed: (message: string) => `Anlegen gescheitert: ${message}`,
      seedAsk: (entries: string, where: string) =>
        `Das ist die erste Vorlage als Datei. Ohne die Vorgaben als Dateien gelten sie bei ${entries} nicht mehr. Die Vorgaben ${where} mit anlegen?`,
      seedAskRepo: 'im Repository',
      seedAskLocal: 'lokal',
      seedAskYes: 'Ja, mit anlegen',
      seedAskNo: 'Nein, nur diese Vorlage',
      seedAskCancel: 'Abbrechen',
      invalid: 'Dateien, die nicht taugen',
      invalidHint:
        'Sie fehlen in der Auswahl: ohne Frontmatter, mit ungültigem Namen, nicht UTF-8, größer als 1 MB oder mit einem Prompt über 10.000 Zeichen.',
      name: 'Name',
      description: 'Beschreibung',
      descriptionHint: 'steht in der Auswahl',
      entries: 'Einstiege',
      entryNames: {
        ticket: 'Ticket',
        'bug-ticket': 'Bug-Ticket',
        'new-ticket': 'Neues Ticket',
        'new-bug': 'Neuer Bug',
        'new-feature': 'Neues Feature',
        'feature-session': 'Session im Feature',
        'epic-session': 'Session im Epic',
        session: 'Session ohne Feature'
      } satisfies Record<TemplateEntry, string>,
      offer: (entry: string) => `An „${entry}“ anbieten`,
      standard: 'Standard',
      implicit: 'Standard, weil keine andere markiert ist',
      otherDefault: (name: string) => `Standard: ${name}`,
      noDefault: 'Standard: keine',
      overruled: (name: string) => `Für dich gilt die lokale „${name}“`,
      notOffered: 'nicht angeboten',
      makeDefault: 'Zum Standard machen',
      makeDefaultLabel: (entry: string) => `Für „${entry}“ zum Standard machen`,
      target: 'Zielspalte beim Start',
      targetWorkflow: (column: string) => `wie Workflow (${column})`,
      targetStays: 'Spalte bleibt',
      targetUnknown: (id: string) => `${id} (gibt es nicht, wie Workflow)`,
      storage: 'Gespeichert',
      storageRepo: 'Im Repo (für alle)',
      storageLocal: 'Lokal (nur für mich)',
      prompt: 'Prompt',
      promptHint:
        'Platzhalter für Tickets: {{datei}}, {{spezifikation}}, {{referenzen}}, {{auftrag}}, {{ticket}}; für Features: {{name}}, {{ordner}}, {{spezifikation}}, {{beschreibung}}, {{ticket}}; für Sessions ohne Feature nur {{datei}} (die Datei aus dem Explorer, sonst leer). Skills direkt in den Text schreiben, etwa `/tdd`.',
      file: 'Datei',
      remove: 'Vorlage löschen',
      removeQuestion: (name: string) => `„${name}“ löschen? Die Datei wird entfernt.`,
      removeConfirm: 'Löschen',
      keep: 'Behalten',
      save: 'Vorlage speichern',
      saveAsFile: 'Als Datei speichern',
      close: 'Schließen',
      saved: (name: string) => `Vorlage „${name}“ gespeichert.`,
      removed: (name: string) => `Vorlage „${name}“ gelöscht.`,
      shadowedNote: 'Für dich gilt die lokale Vorlage gleicher ID. Andere im Team sehen diese hier.',
      shadowingNote: 'Diese lokale Vorlage hat die ID einer Repo-Vorlage und gilt für dich an ihrer Stelle.',
      builtinNote: 'Eingebaute Vorgabe. Speichern legt sie als Datei an.',
      blockedName: 'Die Vorlage braucht einen Namen.',
      blockedPrompt: 'Der Prompt darf nicht leer sein.',
      changed: 'Die Datei hat sich außerhalb geändert oder ist verschwunden. Nichts überschrieben.',
      outside: 'Die Datei hat sich außerhalb geändert, während du sie bearbeitest.',
      reload: 'Neu laden',
      overwrite: 'Überschreiben',
      exists: 'Am Ziel gibt es schon eine Vorlage mit dieser ID. Nichts geschrieben.',
      refused: 'Der Ort führt aus dem Ordner hinaus, oder die ID taugt nicht.',
      failed: (message: string) => `Schreiben gescheitert: ${message}`,
      partial: (id: string, reason: string) => `Die Vorlage ist gespeichert, aber ${id} blieb, wie es war: ${reason}`,
      discardQuestion: (name: string) => `Änderungen an „${name}“ verwerfen?`,
      none: 'Wähl links eine Vorlage oder leg eine neue an.'
    }
  },
  // Verknüpfen von Sessions mit Tickets.
  links: {
    linkTo: 'Mit Ticket oder Feature verknüpfen …',
    linked: (id: string) => `Die Session ist jetzt mit ${id} verknüpft.`,
    unlinked: 'Die Session ist nicht mehr verknüpft.',
    unlinkFailed: 'Die bisherige Verknüpfung ließ sich nicht lösen.',
    relinkFailed: 'Die neue Verknüpfung ließ sich nicht schreiben; die bisherige bleibt.',
    pending: (count: number) =>
      count === 1 ? '1 Verknüpfung steht noch aus.' : `${count} Verknüpfungen stehen noch aus.`,
    discard: 'Verwerfen',
    /** Knopf an Kachel und Kopf einer Session ohne Ticket. */
    link: 'Verknüpfen …',
    /** Titel der Auswahl „Mit Ticket oder Feature verknüpfen“. */
    pickTitle: 'Mit Ticket oder Feature verknüpfen',
    /** Titel der Auswahl, wenn die Session schon hängt (sessions/55). */
    changeTitle: 'Verknüpfung ändern',
    change: 'Verknüpfung ändern …',
    current: (where: string) => `Jetzt: ${where}`,
    unlink: 'Verknüpfung lösen',
    pickHint: 'Die Session kommt an das Ticket oder Feature; die Spalte eines Tickets bleibt.',
    filter: 'Tickets und Features filtern',
    none: 'Kein laufendes Feature in diesem Ordner.',
    noMatch: (query: string) => `Nichts passt zu „${query}“.`,
    /** Eintrag je Gruppe: die Session ans Feature selbst (sessions/54). */
    wholeFeature: 'Feature selbst',
    linkFeature: (feature: string) => `Mit Feature ${feature} verknüpfen`,
    /** An der Session, deren Verknüpfung scheiterte. */
    failed: (id: string) => `${id} nicht verknüpft`,
    failedTitle: (id: string) => `Die Verknüpfung mit ${id} ist gescheitert. Die Session läuft weiter.`
  },
  // Abschnitte eines Tickets in der Übersicht.
  sections: {
    brief: 'Auftrag',
    comments: 'Kommentare',
    commentsCount: (count: number) => `Kommentare (${count})`
  },
  // Status von Hand setzen, in der Status-Zeile der Details (workflow-board/43).
  statusMenu: {
    label: 'Status ändern',
    /** Name des Menüs für Screenreader, mit dem aktuellen Wort. */
    menu: (word: string) => `Status: ${word}. Status ändern`,
    current: 'aktuell',
    hint: 'Die Karte folgt dem Status in seine Spalte; ein Kommentar hinter dem Status bleibt.',
    closedHint: 'Geschlossene und archivierte Tickets ändern ihren Status über „Wieder öffnen“ und „Wiederherstellen“.',
    done: (id: string, word: string) => `${id} ist jetzt „${word}“.`
  },
  // Woher die Workflow-Konfiguration kommt (workflow-board/41).
  configSource: {
    repo: 'Liegt im Repository: `.minimap/workflow.json`',
    repoHint: 'Gilt für alle im Team. Speichern schreibt diese Datei.',
    local: 'Nur auf diesem Rechner',
    localHint: 'Im Repository gespeichert gilt sie für alle, die den Ordner mit Minimap öffnen.',
    storeInRepo: 'Im Repository speichern',
    storing: 'Wird gespeichert …',
    stored: 'Die Konfiguration liegt jetzt in `.minimap/workflow.json`.',
    exists: '`.minimap/workflow.json` gibt es schon. Sie gilt jetzt und bleibt unverändert.',
    /** Neben „Im Repository speichern“, solange der Entwurf geändert ist. */
    storeDirty: 'Legt den gespeicherten Stand an; deine Änderungen hier schreibt danach „Speichern“ in die Datei.',
    refused: 'Der Ordner `.scratch` führt aus diesem Ordner hinaus; Minimap speichert dort nichts.',
    changed: '`.minimap/workflow.json` wurde inzwischen geändert. Minimap hat nichts geschrieben.',
    /** Die Konfiguration änderte sich, während der Dialog offen war und der Entwurf geändert ist. */
    changedWhileEditing: 'Die Konfiguration wurde geändert, während dieser Dialog offen war.',
    changedChoice:
      '„Neu laden“ zeigt den neuen Stand und verwirft deine Änderungen. Bearbeitest du weiter, ersetzt „Speichern“ den neuen Stand.',
    reload: 'Neu laden',
    keepEditing: 'Weiter bearbeiten',
    /** Ein Wort für Screenreader vor der Zeile. */
    label: 'Ort der Konfiguration',
    problem: {
      invalid: '`.minimap/workflow.json` lässt sich nicht lesen. Es gilt die Konfiguration auf diesem Rechner.',
      version:
        '`.minimap/workflow.json` stammt aus einer neueren Minimap. Es gilt die Konfiguration auf diesem Rechner.'
    }
  },
  // Bilder an Bug-Tickets: Einfügen im Dialog „Neuer Bug“ und Anzeige in den Details (workflow-board/42).
  images: {
    label: 'Bilder',
    pasteHint: (key: string) => `Bild einfügen (${key}) oder hierher ziehen: PNG, JPEG, WebP oder GIF.`,
    dropNow: 'Loslassen, um das Bild anzuhängen',
    choose: 'Bild auswählen …',
    preview: (index: number) => `Bild ${index}`,
    remove: (index: number) => `Bild ${index} entfernen`,
    removed: (index: number) => `Bild ${index} entfernt.`,
    tooBig: (max: string) => `Das Bild ist größer als ${max}. Verkleinere es oder schneide es zu.`,
    wrongType: 'Nur PNG, JPEG, WebP und GIF lassen sich anhängen.',
    tooMany: (max: number) => `Höchstens ${max} Bilder je Bug.`,
    invalid: 'Ein Bild ließ sich nicht anhängen: Sein Inhalt passt nicht zum Typ. Nichts wurde angelegt.',
    loading: 'Bild wird geladen …',
    missing: 'Das Bild fehlt.',
    refused: 'Dieses Bild kann Minimap nicht anzeigen.',
    tooLargeToShow: (max: string) => `Das Bild ist größer als ${max} und wird darum nicht angezeigt.`,
    /** Klick aufs Bild in den Details: öffnet es in der Vorschau. */
    open: (label: string) => `${label} groß in der Vorschau öffnen`
  },
  cancel: 'Abbrechen'
}
