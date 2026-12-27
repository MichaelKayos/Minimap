import type { DesignSystemReason } from '../../studio/design-systems-model'
import { designSystemApply } from './studio-design-system-apply'

/** Der Abschnitt „Designsysteme“ in der Seitenleiste des Studios (design-systems/05, D14, D31, D36). */
export const designSystems = {
  heading: 'Designsysteme',
  add: 'Designsystem hinzufügen …',
  toggle: 'Designsysteme ein- oder ausklappen',
  menuLabel: (name: string) => `Aktionen für ${name}`,
  isDefault: 'Standard',
  linkedCount: (n: number) => (n === 1 ? '1 Prototyp' : `${n} Prototypen`),
  outdatedCount: (n: number) => `${n} geändert`,
  invalid: 'Tokens ungültig',
  /** Kein Fehler (D20): Der Ordner wartet auf seine DESIGN.md, oder sie stammt aus einer neueren Fassung. */
  calm: { 'missing-design': 'DESIGN.md fehlt', 'newer-version': 'Neuere Fassung' },
  /** design-systems/08 (D23, D32): Der Token-Block eines Prototyps wartet auf eine freie Session. */
  tokensWaiting: 'Tokens warten',
  inWorktree: 'Im Worktree geändert',
  unset: 'Nicht eingerichtet',
  setUp: 'Einrichten …',
  setUpLabel: (path: string) => `${path} einrichten`,
  showAll: (n: number) => `Alle anzeigen (${n})`,
  showLess: 'Weniger anzeigen',
  failed: 'Designsystem',
  /** Am Prototyp: Leiste, Übernehmen, Ignorieren und Wählen (design-systems/09). */
  apply: designSystemApply,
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
  /** Die Leiste über der Musterseite (design-systems/07, D22, D33). */
  bar: {
    openFile: 'DESIGN.md öffnen',
    pending: (n: number) => `${n} nicht übernommen`
  },
  /** Die Spalte neben der Musterseite (design-systems/07, D25). */
  column: {
    tabs: 'Spalte',
    prototypes: (n: number) => `Prototypen (${n})`,
    noneLinked: 'Keine verknüpften Prototypen'
  },
  /** Wie ein verknüpfter Prototyp steht, als Wort. */
  linkedState: {
    changed: 'Designsystem geändert',
    'tokens-waiting': 'Tokens warten',
    current: 'Aktuell'
  },
  /**
   * „Aus Beschreibung“ und „Aus dem Projekt ableiten“ im Dialog „Neue Session“
   * (design-systems/06, D8, D21): der Startauftrag nennt Dateien und Regeln.
   */
  start: {
    describeSubtitle: 'Designsystem aus Beschreibung',
    deriveSubtitle: 'Designsystem aus dem Projekt',
    describeName: 'Neues Designsystem',
    deriveName: 'Projektstil',
    description: 'Beschreibung',
    request: 'Startauftrag',
    requestEdited: 'angepasst',
    prompt: (name: string, path: string, extra: string) =>
      `Lege das Designsystem „${name}“ an: ${path}/DESIGN.md im DESIGN.md-Format (Tokens im Frontmatter: name, colors, typography, spacing, rounded, components; Leitlinien als Text). Schreibe ${path}/preview.html: Farben, Schriftskala, Abstände und jede Komponente aus components mit ihren Zuständen, nur mit --ds-*-Variablen. ${extra}`,
    deriveExtra: 'Leite alles aus den Stilen und Komponenten des Projekts ab und nenne die Quellen in den Leitlinien.',
    describeExtra: 'Grundlage ist die Beschreibung unten.',
    /** „Session starten …“ an „Musterseite fehlt“ (D29): die DESIGN.md gibt es. */
    specimenPrompt: (name: string, design: string, preview: string) =>
      `Baue die Musterseite des Designsystems „${name}“: ${preview} aus ${design}. Sie zeigt Farben, Schriftskala, Abstände und jede Komponente aus components mit ihren Zuständen, nur mit --ds-*-Variablen.`,
    /** Dasselbe, solange die DESIGN.md fehlt. */
    designFirstPrompt: (name: string, design: string, preview: string) =>
      `Schreibe für das Designsystem „${name}“ zuerst ${design} im DESIGN.md-Format (Tokens im Frontmatter: name, colors, typography, spacing, rounded, components; Leitlinien als Text). Baue dann die Musterseite ${preview}: Farben, Schriftskala, Abstände und jede Komponente aus components mit ihren Zuständen, nur mit --ds-*-Variablen.`
  },
  /** Die Dialoge ohne Session (design-systems/06, D8, D13, D29). */
  importDialog: { title: 'DESIGN.md importieren', file: 'Datei', other: 'Andere Datei …', submit: 'Importieren' },
  duplicateDialog: {
    title: 'Designsystem duplizieren',
    submit: 'Duplizieren',
    copy: (name: string) => `${name} (Kopie)`
  },
  setupDialog: {
    title: 'DESIGN.md einrichten',
    link: 'Am Ort verknüpfen',
    import: 'Als Kopie importieren',
    submit: 'Einrichten'
  },
  /** „Löschen“ mit Ordner, Session und Umhängen (design-systems/12, D15, D34). */
  deleteDialog: {
    title: 'Designsystem löschen',
    folder: 'Ordner',
    session: 'Session',
    move: (n: number) => (n === 1 ? '1 Prototyp umhängen auf' : `${n} Prototypen umhängen auf`),
    affected: 'Betroffene Prototypen',
    none: 'Keins',
    submit: 'Löschen',
    /** Warum Löschen nicht ging; umgehängte Prototypen bleiben umgehängt. */
    reasons: {
      'is-default': 'Erst ein anderes Designsystem als Standard setzen',
      changed: 'Inzwischen geändert; schon umgehängte Prototypen bleiben umgehängt',
      locked: 'Eine Datei ist gerade gesperrt; schon umgehängte Prototypen bleiben umgehängt',
      gone: 'Nicht mehr da',
      other: 'Nicht gelöscht; schon umgehängte Prototypen bleiben umgehängt'
    }
  },
  dialogName: 'Name',
  cancel: 'Abbrechen',
  /** Warum Anlegen, Importieren oder die Dateiwahl nicht ging, als Wort im Dialog. */
  createReasons: {
    exists: 'Gibt es schon',
    missing: 'Datei nicht gefunden',
    outside: 'Datei nicht erlaubt',
    'too-large': 'Datei zu groß',
    'not-text': 'Keine Textdatei',
    'not-a-file': 'Keine Datei',
    unreadable: 'Datei lässt sich nicht lesen',
    'invalid-format': 'DESIGN.md hat kein lesbares Frontmatter',
    conflicted: 'DESIGN.md enthält Konfliktmarken',
    'newer-version': 'Mit neuerer Version gespeichert',
    other: 'Nicht angelegt'
  },
  /** D29: Ohne `preview.html` steht statt der Seite das. */
  specimen: { missing: 'Musterseite fehlt', start: 'Session starten …' },
  /** Die Auswahl im Ideenschritt (design-systems/11, D12, D19). */
  idea: {
    designSystem: 'Designsystem',
    none: 'Keins',
    defaultSuffix: ' (Standard)',
    invalidSuffix: ' · Tokens ungültig',
    tooLarge: (size: number, limit: number) => `Designsystem zu groß (${size} / ${limit} KB)`
  },
  /** Warum „Tokens ungültig“, als Tooltip am Wort. */
  reasons: {
    conflicted: 'DESIGN.md enthält Konfliktmarken',
    'invalid-format': 'DESIGN.md hat kein lesbares Frontmatter',
    'missing-name': 'DESIGN.md nennt keinen Namen',
    'missing-colors': 'DESIGN.md nennt keine Farben',
    'invalid-tokens': 'DESIGN.md enthält ungültige Tokens',
    'missing-design': 'Keine DESIGN.md im Ordner',
    unreadable: 'DESIGN.md lässt sich nicht lesen',
    'invalid-link': 'Verknüpfung ungültig',
    'link-missing': 'Verknüpfte DESIGN.md fehlt',
    'newer-version': 'Mit neuerer Version gespeichert'
  } satisfies Record<DesignSystemReason, string>
}

export type DesignSystemsMessages = typeof designSystems
