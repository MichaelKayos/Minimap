/** Texte: siehe ../../index.ts. Abschnitt `workflow`: Standardspalten, Feature Backlog und Board. */
import type { RootProblem } from '../../../workflow/model'

const tickets = (count: number): string => (count === 1 ? '1 Ticket' : `${count} Tickets`)

const rootProblems: Record<RootProblem, string> = {
  invalid: 'Der Pfad ist ungültig. Erlaubt ist ein relativer Pfad im Ordner, etwa .scratch oder docs/features.',
  outside: 'Der Pfad führt aus dem Ordner hinaus.',
  missing: 'Den Ordner gibt es nicht.',
  'not-folder': 'Der Pfad ist eine Datei, kein Ordner.',
  unreadable: 'Der Ordner lässt sich nicht lesen.'
}

export const board = {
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
    workPackage: {
      show: 'Arbeitsstand öffnen',
      open: 'Arbeitspaket',
      new: 'Neues Arbeitspaket',
      name: 'Name des Arbeitspakets',
      create: 'Arbeitspaket erstellen',
      add: 'Tickets hinzufügen',
      back: 'Zurück zum Backlog',
      clear: 'Auswahl leeren',
      hint: 'Offene Tickets auswählen. Spätere Änderungen am Backlog erweitern das Paket nicht.',
      withPr: 'Minimap legt Arbeitsstand, Worktree, Branch und einen unveröffentlichten PR an.',
      showPr: 'PR öffnen',
      createPr: 'Lokalen PR anlegen',
      prFailure:
        'Die Tickets sind verknüpft. Der PR wurde nicht gespeichert. Prüfe den Branch und gleiche abweichende Ticketfassungen in der Arbeitskopie ab.',
      automatic: 'Minimap legt einen eigenen Worktree und einen Arbeitsstand an.',
      empty: 'Keine weiteren offenen Tickets verfügbar.',
      saving: 'Speichern …',
      saved: 'Arbeitspaket gespeichert',
      retry: 'Erneut versuchen',
      failure: 'Speichern fehlgeschlagen. Prüfe das Git-Repository und die Arbeitsstände.',
      incomplete: 'Der Worktree wurde nur teilweise angelegt. Prüfe ihn unter Arbeitsstände.',
      selected: 'Ausgewählte Tickets',
      capacity: 'Freie Verknüpfungen',
      loose: 'Weitere Features',
      target: 'Ziel',
      assigned: 'Aktive Arbeitspakete',
      loadFailed: 'Verknüpfungen konnten nicht geladen werden.'
    },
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
    /** Das Wort für den Vorrang, am Feature und am Pull Request (workflows/87). */
    fastlane: 'Fastlane',
    allSunset: 'Alle Features in diesem Ordner sind eingestellt.',
    /** Epics im Feature Backlog (workflow-board/49). */
    epics: {
      sectionTitle: 'Epics',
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
      /** Der Schalter „Autopilot“ am Epic, wenn nur einige seiner Features ihn an haben: „2/5“ (workflow-board/62). */
      autopilotShare: (on: number, of: number) => `${on}/${of}`,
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
      setFastlane: 'Als Fastlane markieren',
      removeFastlane: 'Fastlane aufheben',
      removeFromEpic: 'Aus Epic entfernen',
      sunset: 'Das Feature ist eingestellt.'
    },
    /** Epics und Features ordnen (workflow-board/61): Kontextmenü, Ansage der Stelle, Grund, wenn nichts geschrieben wurde. */
    priority: {
      moveUp: 'Nach oben',
      moveDown: 'Nach unten',
      /** Ohne `.minimap/workflow.json`: Die Reihenfolge gilt nur auf diesem Rechner (Q93). */
      local: 'lokal gespeichert',
      position: (title: string, at: number, of: number) => `${title}: Position ${at} von ${of}`,
      refused: {
        'not-ready': 'Reihenfolge nicht gespeichert: Die Konfiguration wird noch gelesen.',
        unlisted: 'Reihenfolge nicht gespeichert: Das Epic steht nicht in workflow.json.',
        changed: 'Reihenfolge nicht gespeichert: Die Konfiguration wurde inzwischen geändert.',
        invalid: 'Reihenfolge nicht gespeichert: Die Konfiguration ist ungültig.',
        failed: 'Reihenfolge nicht gespeichert: Schreiben gescheitert.'
      }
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
    assignmentFailed: 'Ursprünglicher Auftrag nicht gesichert',
    newTicket: 'Neues Ticket',
    newBug: 'Neuer Bug',
    reviewDecision: {
      current: 'aktuell',
      stale: 'veraltet',
      missing: 'ohne Beleg',
      unknown: 'unbekannt',
      verified: 'Nachgewiesen',
      reported: 'Gemeldet',
      attention: 'Klärungsbedarf',
      empty: 'Keine Abnahmekriterien'
    },
    search: 'Tickets suchen',
    openOnly: 'Nur offene',
    layout: 'Ansicht',
    reviewNoteStatus: {
      draft: 'Entwurf',
      open: 'Offen',
      handedOff: 'Übergeben',
      inProgress: 'In Bearbeitung',
      ready: 'Bereit zur Prüfung',
      done: 'Erledigt',
      stale: 'veraltet'
    },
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
    /** Die Fassung stammt aus einem Worktree (worktree-management/12); danach sein Name. */
    inWorktree: 'im Worktree',
    inWorktreeLabel: (name: string) => `im Worktree ${name}`,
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
    /** Alt+← und Alt+→ auf einer Karte; nur als Titel im Befehls-Register (user-interface/05). */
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
  }
}
