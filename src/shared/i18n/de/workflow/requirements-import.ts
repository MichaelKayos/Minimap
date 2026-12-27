/** Texte: siehe ../../index.ts. Abschnitt `workflow`: „Anforderungen importieren“ im Feature Backlog (workflow-board/59–63). */

const files = (count: number): string => (count === 1 ? '1 Datei' : `${count} Dateien`)

export const requirementsImport = {
  /** Eintrag im Menü der Kopfzeile des Feature Backlogs (Spec Entscheidung 12). */
  open: 'Anforderungen importieren …',
  more: 'Weitere Aktionen',
  title: 'Anforderungen importieren',
  source: {
    label: 'Quelle',
    choose: 'Ordner wählen …',
    none: 'Kein Ordner gewählt',
    reading: 'Dateien werden gelesen …',
    read: (count: number) => `${files(count)} gelesen`,
    unreadable: (count: number) => `${files(count)} nicht gelesen`,
    /** Warum eine Datei der Quelle nicht gelesen wurde. */
    reasons: { 'too-large': 'zu groß', 'not-text': 'kein Text', link: 'Verweis', failed: 'nicht lesbar' }
  },
  /** Die Felder der Frontmatter, aus denen der Import liest; Vorgaben siehe Spec. */
  fields: {
    title: 'Felder',
    type: 'Typ',
    parent: 'Elternteil',
    status: 'Status',
    name: 'Titel',
    description: 'Beschreibung',
    order: 'Reihenfolge'
  },
  types: {
    title: 'Typen',
    type: 'Typ',
    count: 'Anzahl',
    target: 'Wird zu',
    kind: 'Art',
    untyped: 'ohne Typ',
    none: 'Keine Typen gefunden',
    targets: {
      epic: 'Epic',
      feature: 'Feature',
      ticket: 'Ticket',
      skip: 'Nicht importieren'
    }
  },
  statuses: {
    title: 'Status',
    value: 'Wert',
    count: 'Anzahl',
    target: 'Status in Minimap',
    empty: 'leer',
    none: 'Keine Tickets oder Features'
  },
  preview: {
    title: 'Vorschau',
    compute: 'Vorschau',
    epics: (count: number) => (count === 1 ? '1 Epic' : `${count} Epics`),
    epicsSplit: (fresh: number, reused: number) => `${fresh} neu · ${reused} wiederverwendet`,
    features: (count: number) => (count === 1 ? '1 Feature' : `${count} Features`),
    tickets: (count: number) => (count === 1 ? '1 Ticket' : `${count} Tickets`),
    skipped: (count: number) => `${count} übersprungen`,
    alreadyImported: (count: number) => `${count} schon importiert`,
    parentMissing: (count: number) => `${count} Elternteil nicht gefunden`,
    duplicateNames: (count: number) => (count === 1 ? '1 doppelter Name' : `${count} doppelte Namen`),
    withoutFeature: (count: number) => `${count} ohne Feature`,
    invalidFrontmatter: (count: number) => `${count} mit ungültiger Frontmatter`,
    more: (count: number) => `und ${count} weitere`
  },
  submit: 'Importieren',
  /** Warum keine Quelle, Übersicht, Vorschau oder kein Import zustande kam (Gründe aus `workflow-import.*`). */
  reasons: {
    missing: 'Den Ordner gibt es nicht.',
    'not-a-folder': 'Das ist kein Ordner.',
    'too-many': 'Der Ordner hat zu viele Dateien.',
    'too-large': 'Der Ordner ist zu groß.',
    'no-files': 'Der Ordner hat keine Markdown-Dateien.',
    overlaps: 'Quelle und Basisordner überschneiden sich.',
    'no-environment': 'Kein Ordner geöffnet.',
    failed: 'Der Ordner ließ sich nicht lesen.',
    'unknown-token': 'Die Quelle ist nicht mehr gewählt.',
    'invalid-mapping': 'Die Zuordnung passt nicht.',
    busy: 'Der Import läuft schon.',
    'too-many-values': 'Die Quelle hat zu viele oder zu lange Typ- oder Statuswerte.',
    'count-failed': 'Die Quelle ließ sich nicht auswerten.',
    'write-failed': 'Der Import ließ sich nicht ausführen.',
    'too-many-existing': 'Im Basisordner liegen zu viele Features oder Tickets.',
    'existing-unreadable': 'Der Basisordner ließ sich nicht vollständig lesen.'
  },
  writing: (done: number, total: number) => `${done} von ${files(total)}`,
  result: {
    created: (count: number) => `${files(count)} angelegt`,
    failed: (count: number) => `${files(count)} gescheitert`,
    /** Ein Epic, für das die Workflow-Konfiguration keinen Platz mehr hat (höchstens 200). */
    tooManyEpics: 'kein Platz mehr für Epics',
    toBacklog: 'Zum Feature Backlog'
  },
  /** Texte in den angelegten Dateien (Spec Entscheidungen 5 und 8): Überschrift der übrigen Frontmatter, Verweis auf das oberste Ticket. */
  file: {
    origin: 'Herkunft',
    partOf: (number: string) => `Teil von #${number}`
  },
  /** Das Feature für Tickets ohne auffindbares Feature (Spec Entscheidung 6). */
  withoutFeature: 'Ohne Feature'
}
