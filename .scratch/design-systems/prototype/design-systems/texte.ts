// Neue Texte des Entwurfs, beim Bau in den Katalog `src/shared/i18n/{de,en}/` unter `studio.designSystems`.
// Wörter, die der Katalog schon hat (Senden, Einreihen, Zurückhalten, Gesendet, Wartet …), kommen von dort.
const de = {
  heading: 'Designsysteme',
  add: 'Designsystem hinzufügen …',
  toggle: 'Designsysteme ein- oder ausklappen',
  menuLabel: (name: string) => `Aktionen für ${name}`,
  isDefault: 'Standard',
  linkedCount: (n: number) => (n === 1 ? '1 Prototyp' : `${n} Prototypen`),
  outdatedCount: (n: number) => `${n} geändert`,
  invalid: 'Tokens ungültig',
  inWorktree: 'Im Worktree geändert',
  unset: 'Nicht eingerichtet',
  setUp: 'Einrichten …',
  empty: 'Keine Designsysteme',
  showAll: (n: number) => `Alle anzeigen (${n})`,
  showLess: 'Weniger anzeigen',
  sidebar: 'Seitenleiste',
  create: {
    describe: 'Aus Beschreibung …',
    derive: 'Aus dem Projekt ableiten …',
    import: 'DESIGN.md importieren …',
    duplicate: 'Duplizieren …'
  },
  menu: {
    open: 'Öffnen',
    makeDefault: 'Standard für neue Prototypen',
    duplicate: 'Duplizieren …',
    remove: 'Löschen …',
    defaultLocked: 'Erst ein anderes Designsystem als Standard setzen'
  },
  bar: {
    label: 'Designsystem',
    none: 'Kein Designsystem',
    changed: 'Designsystem geändert',
    choose: 'Wählen …',
    apply: 'Übernehmen',
    ignore: 'Ignorieren',
    ignored: 'Ignoriert',
    undo: 'Rückgängig',
    openFile: 'DESIGN.md öffnen',
    pending: (n: number) => (n === 1 ? '1 nicht übernommen' : `${n} nicht übernommen`)
  },
  column: {
    notes: (n: number) => `Rückmeldungen (${n})`,
    prototypes: (n: number) => `Prototypen (${n})`,
    tabs: 'Spalte',
    applyAll: (n: number) => `Auf alle übernehmen (${n})`,
    noneLinked: 'Keine verknüpften Prototypen',
    result: (sent: number, waiting: number, skipped: number) =>
      [sent && `${sent} gesendet`, waiting && `${waiting} wartet`, skipped && `${skipped} ohne Session`].filter(Boolean).join(' · ')
  },
  rowState: {
    current: 'Aktuell',
    changed: 'Designsystem geändert',
    tokensWaiting: 'Tokens warten',
    noSession: 'Keine Session'
  },
  preview: {
    heading: (n: number) => (n === 1 ? 'Übernehmen' : `Übernehmen (${n})`),
    plan: { send: 'senden', enqueue: 'einreihen', resume: 'fortsetzen und senden', skip: 'ohne Session' },
    confirm: (n: number) => (n === 1 ? 'Auftrag senden' : `${n} Aufträge senden`)
  },
  specimen: { missing: 'Musterseite fehlt', start: 'Session starten …' },
  newSession: {
    title: 'Neue Session',
    describeSubtitle: 'Designsystem aus Beschreibung',
    deriveSubtitle: 'Designsystem aus dem Projekt',
    name: 'Name',
    description: 'Beschreibung',
    request: 'Startauftrag',
    requestEdited: 'angepasst',
    place: 'Ort',
    windowFolder: 'Ordner des Fensters',
    newWorktree: 'Neuer Worktree',
    start: 'Session starten',
    cancel: 'Abbrechen'
  },
  importDialog: { title: 'DESIGN.md importieren', file: 'Datei', other: 'Andere Datei …', name: 'Name', submit: 'Importieren' },
  duplicateDialog: { title: 'Designsystem duplizieren', name: 'Name', submit: 'Duplizieren', copy: (n: string) => `${n} (Kopie)` },
  linkDialog: {
    title: 'DESIGN.md einrichten',
    link: 'Am Ort verknüpfen',
    import: 'Als Kopie importieren',
    name: 'Name',
    submit: 'Einrichten'
  },
  deleteDialog: {
    title: 'Designsystem löschen',
    folder: 'Ordner',
    session: 'Session',
    move: (n: number) => (n === 1 ? '1 Prototyp umhängen auf' : `${n} Prototypen umhängen auf`),
    submit: 'Löschen'
  },
  chooseDialog: { title: 'Designsystem wählen', submit: 'Wählen', current: 'aktuell' },
  idea: {
    designSystem: 'Designsystem',
    none: 'Keins',
    defaultSuffix: ' (Standard)',
    tooLarge: (size: number, limit: number) => `Designsystem zu groß (${size} / ${limit} KB)`,
    sample: 'Kunden sehen offene Rechnungen und zahlen mehrere auf einmal.'
  },
  requestText: (name: string, path: string, extra: string) =>
    `Lege das Designsystem „${name}“ an: ${path}/DESIGN.md im DESIGN.md-Format (Tokens im Frontmatter: name, colors, typography, spacing, rounded, components; Leitlinien als Text). Schreibe ${path}/preview.html: Farben, Schriftskala, Abstände und jede Komponente aus components mit ihren Zuständen, nur mit --ds-*-Variablen. ${extra}`,
  deriveExtra: 'Leite alles aus den Stilen und Komponenten des Projekts ab und nenne die Quellen in den Leitlinien.',
  describeExtra: 'Grundlage ist die Beschreibung unten.'
}

export type Texts = typeof de

const en: Texts = {
  heading: 'Design systems',
  add: 'Add design system …',
  toggle: 'Expand or collapse design systems',
  menuLabel: (name) => `Actions for ${name}`,
  isDefault: 'Default',
  linkedCount: (n) => (n === 1 ? '1 prototype' : `${n} prototypes`),
  outdatedCount: (n) => `${n} changed`,
  invalid: 'Tokens invalid',
  inWorktree: 'Changed in worktree',
  unset: 'Not set up',
  setUp: 'Set up …',
  empty: 'No design systems',
  showAll: (n) => `Show all (${n})`,
  showLess: 'Show fewer',
  sidebar: 'Sidebar',
  create: {
    describe: 'From description …',
    derive: 'Derive from project …',
    import: 'Import DESIGN.md …',
    duplicate: 'Duplicate …'
  },
  menu: {
    open: 'Open',
    makeDefault: 'Default for new prototypes',
    duplicate: 'Duplicate …',
    remove: 'Delete …',
    defaultLocked: 'Make another design system the default first'
  },
  bar: {
    label: 'Design system',
    none: 'No design system',
    changed: 'Design system changed',
    choose: 'Choose …',
    apply: 'Apply',
    ignore: 'Ignore',
    ignored: 'Ignored',
    undo: 'Undo',
    openFile: 'Open DESIGN.md',
    pending: (n) => `${n} not applied`
  },
  column: {
    notes: (n) => `Notes (${n})`,
    prototypes: (n) => `Prototypes (${n})`,
    tabs: 'Column',
    applyAll: (n) => `Apply to all (${n})`,
    noneLinked: 'No linked prototypes',
    result: (sent, waiting, skipped) =>
      [sent && `${sent} sent`, waiting && `${waiting} waiting`, skipped && `${skipped} without session`].filter(Boolean).join(' · ')
  },
  rowState: {
    current: 'Current',
    changed: 'Design system changed',
    tokensWaiting: 'Tokens waiting',
    noSession: 'No session'
  },
  preview: {
    heading: (n) => (n === 1 ? 'Apply' : `Apply (${n})`),
    plan: { send: 'send', enqueue: 'queue', resume: 'resume and send', skip: 'no session' },
    confirm: (n) => (n === 1 ? 'Send request' : `Send ${n} requests`)
  },
  specimen: { missing: 'Specimen page missing', start: 'Start session …' },
  newSession: {
    title: 'New session',
    describeSubtitle: 'Design system from description',
    deriveSubtitle: 'Design system from project',
    name: 'Name',
    description: 'Description',
    request: 'Start request',
    requestEdited: 'edited',
    place: 'Location',
    windowFolder: 'Window folder',
    newWorktree: 'New worktree',
    start: 'Start session',
    cancel: 'Cancel'
  },
  importDialog: { title: 'Import DESIGN.md', file: 'File', other: 'Other file …', name: 'Name', submit: 'Import' },
  duplicateDialog: { title: 'Duplicate design system', name: 'Name', submit: 'Duplicate', copy: (n) => `${n} (copy)` },
  linkDialog: {
    title: 'Set up DESIGN.md',
    link: 'Link in place',
    import: 'Import as copy',
    name: 'Name',
    submit: 'Set up'
  },
  deleteDialog: {
    title: 'Delete design system',
    folder: 'Folder',
    session: 'Session',
    move: (n) => (n === 1 ? 'Move 1 prototype to' : `Move ${n} prototypes to`),
    submit: 'Delete'
  },
  chooseDialog: { title: 'Choose design system', submit: 'Choose', current: 'current' },
  idea: {
    designSystem: 'Design system',
    none: 'None',
    defaultSuffix: ' (default)',
    tooLarge: (size, limit) => `Design system too large (${size} / ${limit} KB)`,
    sample: 'Customers see open invoices and pay several at once.'
  },
  requestText: (name, path, extra) =>
    `Create the design system “${name}”: ${path}/DESIGN.md in DESIGN.md format (tokens in the frontmatter: name, colors, typography, spacing, rounded, components; guidance as prose). Write ${path}/preview.html: colours, type scale, spacing and every component in components with its states, using only --ds-* variables. ${extra}`,
  deriveExtra: 'Derive everything from the project’s styles and components and name the sources in the guidance.',
  describeExtra: 'Base it on the description below.'
}

export function texts(language: string): Texts {
  return language === 'en' ? en : de
}
