/** Texte: siehe ../index.ts. Abschnitt `browser`: die Browser-Ansicht des Studios (design-studio/09). */
export const browser = {
  heading: 'Studio',
  model: 'Produktmodell',
  tabs: 'Browser-Tabs',
  draftUnavailable: 'Die Quelle dieser Rückmeldung ist nicht verfügbar.',
  resumeDraft: 'Kommentar fortsetzen',
  draftFailure: {
    title: 'Kommentar nicht gesichert',
    body: 'Der Entwurf konnte lokal nicht gespeichert werden. Bei Abbruch bleiben Tab und Eingabe geöffnet.',
    action: 'Erneut versuchen'
  },
  draftLeave: {
    body: 'Der Studio-Kommentar konnte nicht gesichert werden. Beim Verwerfen gehen nur ungesicherte Änderungen beim Schließen verloren. Die letzte gespeicherte Fassung bleibt erhalten.',
    keep: 'Weiterbearbeiten',
    discard: 'Ungesicherte Änderungen verwerfen'
  },
  newTab: 'Neuer Tab',
  closeTab: 'Tab schließen',
  /** Ein neunter Tab (S14). */
  limit: 'Höchstens 8 Tabs',
  untitled: 'Neuer Tab',
  /** Der Tab, den die Session nach Freigabe prüfen darf (design-studio/20). */
  checkTab: 'Prüftab',
  back: 'Zurück',
  forward: 'Vorwärts',
  reload: 'Neu laden',
  stop: 'Stopp',
  address: 'Adresse',
  origin: {
    file: 'Lokale Datei',
    'local-server': 'Lokaler Server',
    external: 'Extern'
  },
  modes: 'Modus',
  mode: {
    browse: 'Durchsuchen',
    elements: 'Elemente markieren',
    area: 'Bereich markieren'
  },
  loading: 'Lädt',
  empty: {
    title: 'Kein Tab offen',
    open: 'Prototyp öffnen'
  },
  problem: {
    unreachable: 'Dev-Server nicht erreichbar',
    blocked: 'Adresse blockiert',
    crashed: 'Browser-Tab wurde beendet',
    unavailable: 'Browser nicht verfügbar',
    failed: 'Seite nicht geladen',
    retry: 'Erneut versuchen',
    changeAddress: 'Adresse ändern'
  },
  frozen: 'Eingefrorene Seite',
  /** Die Datei wurde gespeichert, während ein Entwurf oder eine Markierung offen ist (BR-06). */
  newVersion: 'Neue Version verfügbar',
  /** Viewport-Auswahl und Rahmen der Seite (design-studio/12). */
  viewport: {
    label: 'Viewport',
    fit: 'An Fläche anpassen',
    desktop: 'Desktop',
    tablet: 'Tablet',
    mobile: 'Mobil',
    custom: 'Eigene Größe',
    customEdit: 'Eigene Größe …',
    /** Die Größe neben dem Namen eines Presets und unter dem Rahmen. */
    size: (width: number, height: number) => `${width} × ${height}`,
    scaled: (percent: number) => `${percent} %`,
    fitted: 'angepasst',
    dialog: {
      title: 'Eigene Größe',
      unit: 'CSS-Pixel',
      width: 'Breite (320–1920)',
      height: 'Höhe (320–1440)',
      outOfRange: 'Breite 320–1920, Höhe 320–1440',
      cancel: 'Abbrechen',
      apply: 'Übernehmen'
    }
  },
  /** Elemente und Bereich markieren (design-studio/13, 14). */
  marking: {
    noTarget: 'Kein Ziel',
    noArea: 'Kein Bereich',
    chosen: (count: number) => `${count} gewählt`,
    area: (width: number, height: number) => `Bereich ${width} × ${height}`,
    /** Ein neuntes Ziel (Q20). */
    limit: 'Höchstens 8 Ziele',
    /** Die Seite ließ sich nicht einfrieren oder antwortet nicht über CDP. */
    unavailable: 'Markieren nicht möglich',
    /** Aufnahme abgewiesen (design-studio/14): über 2 MiB oder 100 MiB je Umgebung. */
    'too-large': 'Aufnahme zu groß',
    'over-budget': 'Speicher für Aufnahmen voll',
    elementList: 'Elementliste …',
    areaInput: 'Bereich eingeben …',
    addComment: 'Kommentar hinzufügen',
    layer: 'Markierfläche',
    /** ARIA-Rollen der Ziele als Wort (Elementliste, Ziel einer Rückmeldung); unbekannte bleiben, wie sie sind. */
    roles: {
      button: 'Button',
      link: 'Link',
      heading: 'Überschrift',
      textbox: 'Textfeld',
      searchbox: 'Suchfeld',
      combobox: 'Auswahl',
      listbox: 'Liste',
      option: 'Option',
      checkbox: 'Kästchen',
      radio: 'Optionsfeld',
      switch: 'Schalter',
      tab: 'Reiter',
      navigation: 'Navigation',
      main: 'Hauptbereich',
      banner: 'Kopfzeile',
      contentinfo: 'Fußzeile',
      region: 'Bereich',
      form: 'Formular',
      dialog: 'Dialog',
      table: 'Tabelle',
      row: 'Zeile',
      cell: 'Zelle',
      columnheader: 'Spaltenkopf',
      list: 'Liste',
      listitem: 'Listeneintrag',
      img: 'Bild',
      menuitem: 'Menüeintrag'
    } as Readonly<Record<string, string>>,
    list: {
      title: 'Elemente',
      count: (count: number) => `${count} auf dieser Seite`,
      empty: 'Keine benannten Elemente',
      loading: 'Lädt',
      done: 'Fertig'
    },
    areaDialog: {
      title: 'Bereich eingeben',
      unit: 'CSS-Pixel',
      x: 'x',
      y: 'y',
      width: 'Breite',
      height: 'Höhe',
      'not-a-number': 'Nur ganze Zahlen ab 0',
      'too-small': 'Mindestens 8 × 8',
      outside: 'Außerhalb der Seite',
      cancel: 'Abbrechen',
      apply: 'Übernehmen'
    }
  }
}

export type BrowserMessages = typeof browser
