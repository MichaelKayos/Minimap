/** Texte: siehe ../index.ts. Abschnitt `workflow`: Features, Board und Ticket-Details. */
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
    research: 'Recherche',
    prototype: 'Prototyp',
    grilling: 'Klärung',
    review: 'Nachprüfung'
  } as Record<string, string>,
  colors: {
    slate: 'Grau',
    violet: 'Violett',
    blue: 'Blau',
    amber: 'Bernstein',
    teal: 'Petrol',
    green: 'Grün'
  },
  features: {
    title: 'Features',
    open: 'Features',
    openHint: 'Features und Tickets dieses Ordners',
    back: 'Sessions',
    newFeature: 'Neues Feature',
    configure: 'Workflow konfigurieren',
    count: (count: number) => (count === 1 ? '1 Feature' : `${count} Features`),
    search: 'Features suchen',
    shown: (shown: number, all: number) => `${shown} von ${all === 1 ? '1 Feature' : `${all} Features`}`,
    noMatch: (query: string) => `Kein Feature passt zu „${query}“.`,
    empty: 'Keine Features in diesem Ordner.',
    emptyHint: (root: string) => `Ein Feature ist ein Ordner unter ${root}/ mit spec.md, map.md oder issues/.`,
    noTickets: 'Keine Tickets',
    loading: 'Features werden gelesen …',
    rootProblem: (root: string, problem: RootProblem) => `Ticket-Ordner ${root}: ${rootProblems[problem]}`,
    missingRootHint: '„Neues Feature“ legt ihn an.',
    unreadable: (paths: readonly string[]) =>
      paths.length === 1 ? `Eine Datei ließ sich nicht lesen: ${paths[0]}` : `${paths.length} Dateien ließen sich nicht lesen: ${paths.join(', ')}`,
    openFeature: (title: string) => `Board ${title} öffnen`
  },
  counts: {
    open: 'offen',
    blocked: 'blockiert',
    closed: 'geschlossen',
    withSession: 'mit laufender oder wartender Session',
    label: 'Tickets je Zustand'
  },
  board: {
    back: 'Features',
    newTicket: 'Neues Ticket',
    search: 'Tickets suchen',
    openOnly: 'Nur offene',
    shown: (shown: number, all: number) => `${shown} von ${tickets(all)}`,
    empty: 'Dieses Feature hat noch keine Tickets.',
    gone: 'Dieses Feature gibt es nicht mehr.',
    columns: 'Workflow-Spalten',
    noCards: 'Keine Tickets',
    blocked: (numbers: readonly string[]) => `Blockiert · ${numbers.map((number) => `#${number}`).join(', ')}`,
    resolved: 'resolved',
    noStatus: 'ohne Status',
    startSession: (id: string) => `Session für ${id} starten`,
    openSession: (id: string) => `Session zu ${id} öffnen`,
    moved: (id: string, column: string) => `${id} ist jetzt in „${column}“.`,
    dragHint: 'Karten lassen sich zwischen Spalten ziehen. Mit der Tastatur: Ticket öffnen und die Spalte wählen.'
  },
  ticket: {
    label: 'Ticket-Details',
    close: 'Ticket-Details schließen',
    overview: 'Übersicht',
    markdown: 'Markdown',
    view: 'Ticketansicht',
    column: 'Workflow-Spalte',
    fromStage: 'Aus Frontmatter · stage',
    fromStatus: 'Aus dem Tracker-Status',
    status: 'Triage-Status',
    noStatus: 'keiner',
    blockedBy: 'Blockiert durch',
    missingTicket: (number: string) => `#${number} · Ticket fehlt`,
    references: 'Dateireferenzen',
    referenceCount: (count: number) => (count === 1 ? '1 verknüpft' : `${count} verknüpft`),
    dropHere: 'Datei aus dem Explorer hierher ziehen',
    dropNow: 'Loslassen, um die Datei zu verknüpfen',
    chooseFile: 'Datei auswählen',
    enterPath: 'Pfad eingeben',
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
    sessions: 'Verknüpfte Sessions',
    noSessions: 'Noch keine Session zu diesem Ticket.',
    unknownSession: (id: string) => `Session ${id.slice(0, 8)} (nicht mehr in der Liste)`,
    resolve: 'Ticket schließen',
    resolveHint: {
      criteria: 'Schließen geht, wenn alle Abnahmekriterien geprüft sind.',
      blocked: 'Schließen geht, wenn alle Abhängigkeiten aufgelöst sind.',
      closed: 'Das Ticket ist geschlossen.'
    },
    resolved: (id: string) => `${id} geschlossen.`,
    startSession: 'Session starten',
    gone: 'Das Ticket gibt es nicht mehr. Es wurde vermutlich verschoben oder gelöscht.',
    conflict: 'Die Datei wurde inzwischen geändert. Minimap hat nichts geschrieben und zeigt jetzt den aktuellen Stand.',
    reapply: 'Änderung erneut anwenden',
    discard: 'Verwerfen',
    refused: {
      blocked: 'Abgelehnt: Das Ticket hat offene Abhängigkeiten.',
      criteria: 'Abgelehnt: Nicht alle Abnahmekriterien sind geprüft.',
      closed: 'Abgelehnt: Das Ticket ist geschlossen.',
      column: 'Abgelehnt: In diese Spalte kann das Ticket nicht.',
      outside: 'Abgelehnt: Der Pfad liegt außerhalb des Ordners.',
      unsupported: 'Abgelehnt: Der Dateiname enthält ein Zeichen, das Windows nicht erlaubt.',
      gone: 'Abgelehnt: Dieses Kriterium steht nicht mehr in der Datei.',
      limit: 'Abgelehnt: Das Ticket hat schon die größte Zahl an Dateireferenzen.'
    },
    writeFailed: (message: string) => `Speichern gescheitert: ${message}`,
    linkFailed: 'Die Session läuft, aber die Verknüpfung mit dem Ticket ist gescheitert.',
    retryLink: 'Erneut verknüpfen'
  },
  newTicket: {
    title: 'Neues Ticket',
    name: 'Titel',
    type: 'Typ',
    description: 'Beschreibung',
    hint: (column: string) => `Das Ticket erhält die nächste freie Nummer und den Status needs-triage und landet in „${column}“.`,
    create: 'Ticket anlegen',
    created: (path: string) => `Ticket ${path} angelegt.`
  },
  newFeature: {
    title: 'Neues Feature',
    name: 'Name',
    slug: 'Ordnername',
    slugHint: 'Kleinbuchstaben, Ziffern und Bindestriche',
    description: 'Beschreibung (optional)',
    result: 'Ergebnis',
    hint: 'Legt den Ordner mit spec.md (Name und Beschreibung) und issues/ an. Vorhandene Ordner bleiben unverändert.',
    hintWithSession: 'Legt den Ordner mit spec.md (Name und Beschreibung), issues/ und dem Ticket „Erstes Konzept“ an und startet dazu eine Session, die dich nach dem Feature fragt. Vorhandene Ordner bleiben unverändert.',
    create: 'Feature anlegen',
    exists: 'Ein Eintrag mit diesem Ordnernamen existiert bereits. Er bleibt unverändert.',
    invalidName: 'Der Ordnername ist ungültig.',
    reserved: 'Windows reserviert diesen Ordnernamen.',
    invalidRoot: 'Der Ticket-Ordner aus der Konfiguration taugt nicht. Prüfe ihn unter „Workflow konfigurieren“.',
    partial: (created: readonly string[]) =>
      created.length ? `Teilweise angelegt: ${created.join(', ')}. Vorhandene Inhalte blieben unverändert.` : 'Nichts angelegt.',
    complete: 'Fehlendes ergänzen',
    sessionFailed: (message: string) => `Das Feature ist angelegt, die Session ließ sich aber nicht starten: ${message}`
  },
  config: {
    title: 'Workflow konfigurieren',
    intro: (folder: string) =>
      `Konfiguration für den Ordner ${folder}. Neue Spalten erhalten eine stabile ID. Ein Ticket nutzt zuerst stage, sonst die Status-Zuordnung. resolved hat Vorrang.`,
    folder: 'Ticket-Ordner',
    root: 'Basisordner für Features',
    rootHint: 'Relativer Pfad im Ordner, etwa .scratch oder docs/features.',
    rootOk: 'Ordner gefunden.',
    columns: 'Spalten und Reihenfolge',
    columnName: (position: number) => `Name der Spalte ${position}`,
    columnColor: (position: number) => `Farbe der Spalte ${position}`,
    left: (title: string) => `${title} nach links`,
    right: (title: string) => `${title} nach rechts`,
    remove: (title: string) => `${title} entfernen`,
    removeBlocked: (title: string) => `${title} enthält Tickets mit stage oder wird gebraucht`,
    addColumn: 'Spalte hinzufügen',
    newColumn: 'Neue Spalte',
    mapping: 'Status-Zuordnung',
    fallback: 'Fehlender oder unbekannter Status',
    session: 'Session-Start',
    target: 'Vorgeschlagene Zielspalte',
    keepColumn: 'Spalte beibehalten',
    prompt: 'Vorlage für die erste Nachricht',
    placeholders: 'Platzhalter: {{datei}}, {{spezifikation}}, {{referenzen}} und {{auftrag}} (englisch: {{file}}, {{spec}}, {{references}}, {{task}}).',
    featureSession: 'Bei „Neues Feature“ gleich eine Session starten',
    featureSessionHint: 'Legt das Ticket „Erstes Konzept“ an und startet daran eine Session, die dich nach dem Feature fragt. Ohne Haken entstehen nur Ordner und Dateien.',
    featurePrompt: 'Vorlage für die erste Nachricht zu einem neuen Feature',
    featurePlaceholders: 'Platzhalter: {{name}}, {{ordner}}, {{spezifikation}}, {{beschreibung}} und {{ticket}} (englisch: {{folder}}, {{spec}}, {{description}}).',
    cancel: 'Abbrechen',
    save: 'Übernehmen',
    saved: 'Workflow-Einstellungen gespeichert.'
  },
  start: {
    preset: (id: string) => `Aus Ticket ${id}`,
    move: (column: string) => `Ticket nach „${column}“ verschieben`,
    alreadyLinked: 'Dieses Ticket hat bereits eine verknüpfte Session.'
  },
  session: {
    ticket: (id: string, title: string) => `Ticket ${id}: ${title}`,
    openTicket: (id: string) => `Ticket ${id} im Board öffnen`
  },
  cancel: 'Abbrechen'
}
