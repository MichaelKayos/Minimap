/**
 * Die Übersicht der Tastenkürzel (hotkeys-anzeigen/02): Bereiche, die Texte des
 * Katalogs der ortsgebundenen Kürzel (`src/shared/key-catalog.ts`) und die Namen
 * von Tasten, die je Sprache anders heißen. Die Titel der Befehle stehen beim
 * Befehls-Register.
 */
export const keyOverview = {
  /** Titel der Übersicht und Aktion, die sie öffnet. */
  title: 'Tastenkürzel',
  /** Nur im Dialog „Tastenkürzel“ (hotkeys-anzeigen/03). */
  dialog: {
    filter: 'Kürzel suchen',
    none: (query: string) => `Keine Kürzel für „${query}“`,
    or: 'oder',
    close: 'Schließen',
    scroll: 'scrollen',
    dismiss: 'schließen'
  },
  areas: {
    general: 'Allgemein',
    search: 'Suche',
    go: 'Gehe zu',
    panes: 'Felder',
    grid: 'Raster',
    tree: 'Explorer und Session-Baum',
    board: 'Board',
    view: 'Ansicht',
    terminal: 'Terminal'
  },
  /** Was ein Kürzel aus dem Katalog tut. */
  actions: {
    chooseHit: 'Treffer wählen',
    openHit: 'Treffer öffnen',
    openHitBeside: 'Treffer daneben öffnen',
    nextSearchFilter: 'Nächster, voriger Filter der Suche',
    showTab: 'Tab 1 bis 8 zeigen',
    closeOverlay: 'Suche, Dialog oder Popup schließen',
    backToGrid: 'Zurück ins Raster',
    moveBetweenTiles: 'Zur Kachel daneben',
    firstLastTile: 'Erste, letzte Kachel',
    openTile: 'Kachel öffnen',
    openItem: 'Öffnen, auf- und zuklappen',
    itemMenu: 'Menü des Eintrags',
    paste: 'Einfügen',
    copy: 'Kopieren, sonst an claude',
    copyOnly: 'Nur kopieren',
    newLine: 'Neue Zeile',
    selectText: 'Text markieren',
    copyOrPaste: 'Markierung kopieren, sonst einfügen',
    newNote: 'Neue Notiz',
    moveNote: 'Notiz verschieben',
    zoomSurface: 'Vergrößern, verkleinern',
    fitSurface: 'Alles einpassen',
    moveSurface: 'Ausschnitt oder Auswahl verschieben',
    chooseItem: 'Karte oder Strich wählen'
  },
  /** Der Ort, an dem ein Kürzel gilt, wenn die Überschrift ihn nicht schon nennt. */
  where: {
    readingView: 'Leseansicht, Vorschau',
    newSessionButton: 'auf „Neue Session“',
    sessionTree: 'Session-Baum',
    commitMessage: 'Commit-Nachricht',
    recentFolders: 'Startseite, zuletzt geöffnet',
    featureBacklog: 'Feature Backlog',
    focusedTicket: 'Ticket mit Fokus',
    markdown: 'Markdown-Vorschau',
    selection: 'Auswahl im Dokument',
    nativeSession: 'native Session',
    whiteboard: 'Whiteboard',
    whiteboardNote: 'Whiteboard, Notiz mit Fokus',
    whiteboardEditor: 'Whiteboard-Editor, Fläche mit Fokus'
  },
  /** Tasten, deren Name je Sprache anders ist; der Schlüssel ist der Name im Accelerator. */
  keys: {
    Home: 'Pos1',
    End: 'Ende',
    Space: 'Leertaste',
    Click: 'Klick',
    Drag: 'Ziehen',
    RightClick: 'Rechtsklick',
    Escape: 'Esc',
    Delete: 'Entf',
    Backspace: '⌫',
    ContextMenu: 'Menütaste'
  },
  /** Namen von Tasten nur für den Filter; die Beschriftung bleibt (← ↑ → ↓, Pos1). */
  keyNames: {
    Left: 'Pfeil links',
    Right: 'Pfeil rechts',
    Up: 'Pfeil hoch',
    Down: 'Pfeil runter',
    Home: 'Home',
    End: 'End'
  }
}

export type KeyOverviewMessages = typeof keyOverview
