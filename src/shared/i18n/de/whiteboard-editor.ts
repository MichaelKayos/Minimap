/** Der Editor eines Whiteboards: Kopf, Werkzeugleiste, Schnellaktionen und Inspektor (whiteboard-canvas/07). */
export const whiteboardEditor = {
  content: 'Inhalt',
  contentTitle: 'Projektinhalt einfügen',
  tools: 'Zeichenwerkzeuge',
  surface: 'Zeichenfläche',
  select: 'Auswahl',
  undo: 'Rückgängig',
  redo: 'Wiederholen',
  more: 'Weitere Aktionen',
  quickBar: 'Schnellbearbeitung',
  objectMore: 'Weitere Aktionen zur Auswahl',
  menu: {
    label: 'Aktionen',
    details: 'Details öffnen',
    remove: 'Entfernen'
  },
  inspector: {
    label: 'Details',
    close: 'Details schließen',
    board: 'Board',
    many: 'Mehrfachauswahl',
    manyCount: (count: number) => `${count} Elemente`,
    group: 'Gruppe',
    edge: 'Verbindung',
    kinds: { text: 'Text', file: 'Datei', link: 'Link', group: 'Gruppe' },
    untitled: 'Ohne Titel',
    contents: 'Inhalt',
    nodes: 'Elemente',
    edges: 'Verbindungen',
    geometry: 'Position und Größe',
    x: 'X',
    y: 'Y',
    width: 'Breite',
    height: 'Höhe',
    apply: 'Übernehmen',
    look: 'Darstellung',
    actions: 'Bearbeiten',
    members: (count: number) => `Elemente · ${count}`,
    editText: 'Text bearbeiten',
    flip: 'Richtung umkehren',
    fit: 'Auswahl einpassen',
    remove: 'Entfernen',
    connection: (from: string, to: string) => `${from} → ${to}`
  }
}

export type WhiteboardEditorMessages = typeof whiteboardEditor
