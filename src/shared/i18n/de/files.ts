/** Texte: siehe ../index.ts. Abschnitt `files`: Explorer, Suche, Vorschau, Leseansicht. */
export const files = {
  explorer: {
    title: 'Explorer',
    collapseAll: 'Alle zuklappen',
    searchFile: 'Datei suchen',
    searchFileShortcut: (shortcut: string) => `Datei suchen (${shortcut})`,
    readingFolders: 'Ordner werden gelesen …',
    /** Hinweis unter einem aufgeklappten Ordner. */
    note: { unreadable: 'Ordner nicht lesbar', empty: 'Ordner ist leer' },
    link: 'Verweis',
    linkOutside: 'Verweis auf ein Ziel außerhalb des Ordners',
    linkBroken: 'Verweis ohne Ziel',
    noMention: 'Der Name lässt sich nicht ans Terminal übergeben.'
  },
  fileSearch: {
    label: 'Datei suchen',
    field: 'Dateiname oder Pfad',
    placeholder: 'Dateiname oder Pfad …',
    close: 'Dateisuche schließen',
    hits: 'Treffer',
    failed: 'Die Suche ist ausgefallen.',
    updating: 'Treffer werden aktualisiert …',
    reading: 'Dateien werden gelesen …',
    noMatch: 'Keine Datei passt.',
    unreadable: (count: number) =>
      count === 1
        ? 'Ein Ordner ist nicht lesbar. Seine Dateien fehlen in der Suche.'
        : `Nicht lesbare Ordner: ${count}. Ihre Dateien fehlen in der Suche.`,
    /** `shown`: die Zahl, nach der Sprache formatiert. */
    tooManyFiles: (count: number, shown = String(count)) =>
      `Der Ordner hat mehr als ${shown} ${count === 1 ? 'Datei' : 'Dateien'}. Die tiefsten fehlen in der Suche.`,
    firstHits: (count: number) => (count === 1 ? 'Erster Treffer' : `Erste ${count} Treffer`),
    fileCount: (count: number) => (count === 1 ? '1 Datei' : `${count} Dateien`),
    choose: 'wählen',
    open: 'öffnen'
  },
  folderSearch: {
    field: 'Startordner',
    placeholder: 'Ordner suchen …',
    reading: 'Ordner werden gelesen …',
    hits: 'Passende Startordner',
    noMatch: 'Kein Ordner passt.',
    firstHits: (count: number) => (count === 1 ? 'Nur der erste Treffer.' : `Nur die ersten ${count} Treffer.`),
    tooManyFolders: 'Der Ordner hat zu viele Unterordner. Die tiefsten fehlen in der Suche.',
    wholeEnvironment: (name: string) => `${name} (ganzer Ordner)`
  },
  preview: {
    backTitle: 'Zurück zum Raster',
    back: '◀ Raster',
    view: 'Ansicht',
    rendered: 'Gerendert',
    source: 'Quelltext',
    closeHalf: 'Diese Hälfte schließen',
    more: 'Weitere Aktionen für die Datei',
    truncated: (size: string) =>
      `Die Datei ist groß. Hier steht nur der Anfang (${size}), und sie lässt sich nicht bearbeiten.`,
    openExternally: 'Im Standardprogramm öffnen',
    openFailed: (error: string) => `Ließ sich nicht öffnen: ${error}`,
    content: 'Inhalt der Datei',
    reading: 'Datei wird gelesen …',
    rendering: 'Markdown wird dargestellt …',
    nothing: 'Keine Vorschau',
    imageTooLarge: (size: string) => `Das Bild ist größer als ${size}.`,
    missing: 'Diese Datei gibt es nicht (mehr).',
    outside: 'Der Verweis führt zu einem Ziel außerhalb des Ordners.',
    unreadable: 'Die Datei ließ sich nicht lesen.',
    imageBroken: 'Das Bild ließ sich nicht anzeigen.'
  },
  /** Bearbeiten in der Vorschau: Speichern, Änderungen von außen, Rückfragen. */
  editing: {
    textArea: 'Text der Datei',
    unsavedMark: 'Ungespeicherte Änderungen',
    notice: {
      changed: 'Die Datei wurde außerhalb geändert.',
      missing: 'Die Datei wurde außerhalb gelöscht oder umbenannt. Speichern legt sie neu an.',
      unreadable: 'Die Datei wurde außerhalb geändert und ist kein bearbeitbarer Text mehr.'
    },
    reload: 'Neu laden',
    keepMine: 'Meine Fassung behalten',
    saveFailed: (reason: string) => `Das Speichern ist fehlgeschlagen: ${reason}`,
    unsaved: (name: string) => `„${name}“ hat ungespeicherte Änderungen.`,
    unsavedDetail: 'Speichern oder verwerfen?',
    changedOutside: (name: string) => `„${name}“ wurde außerhalb geändert.`,
    changedOutsideDetail: 'Speichern überschreibt die Änderungen von außen.',
    save: 'Speichern',
    discard: 'Verwerfen',
    overwrite: 'Überschreiben',
    cancel: 'Abbrechen'
  },
  /** Im HTML aus dem Arbeits-Thread der Vorschau (`preview/markdown.ts`). */
  markdown: {
    /** Überschrift der Eigenschaften aus dem Kopf (Frontmatter). */
    properties: 'Eigenschaften',
    empty: 'Leer',
    image: (name: string) => `Bild: ${name}`,
    embedded: 'eingebettet',
    diagramFailed: (error: string) => `Diagramm nicht darstellbar: ${error}`
  },
  reading: {
    /** Vor `/bg`. */
    hostApp: (app: 'desktop' | 'vscode') =>
      `Läuft ${app === 'desktop' ? 'in der Claude-Desktop-App' : 'in VS Code'}. Kein „Übernehmen“: Das geht nur aus einem Terminal mit`,
    /** Nach `/bg`. */
    hostAppAfter: '. Du kannst hier mitlesen und die Session fortsetzen, sobald sie beendet ist.',
    terminal: 'Diese Session läuft in einem Terminal. Tippe dort',
    terminalAfter: ', um sie zu übernehmen.',
    resumeFailed: (error: string) => `Fortsetzen nicht möglich: ${error}`,
    history: 'Verlauf',
    loadFailed: (error: string) => `Der Verlauf ließ sich nicht laden: ${error}`,
    loading: 'Verlauf wird geladen …',
    empty: 'Noch keine Nachrichten.',
    you: 'Du',
    claude: 'Claude',
    subagent: 'Subagent',
    tool: 'Werkzeug'
  }
}

export type FilesMessages = typeof files
