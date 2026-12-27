/** Das Whiteboard: über der App (app-whiteboards/02) und als leere Fläche (app-whiteboards/05). */
export const whiteboard = {
  /** Der Umschalter in der Titelzeile und der Name der Fläche über der App. */
  overApp: 'Auf der App zeichnen',
  create: 'Neues Whiteboard',
  /** Name der Leiste mit den Werkzeugen. */
  board: 'Whiteboard',
  tools: { laser: 'Laserpointer', pen: 'Stift', arrow: 'Pfeil' },
  inks: { white: 'Weiß', blue: 'Blau', yellow: 'Gelb', red: 'Rot' },
  note: 'Notiz',
  deleteNote: 'Notiz löschen',
  undo: 'Rückgängig',
  clear: 'Alles löschen',
  open: 'Whiteboard öffnen',
  openInEditor: 'Im Editor öffnen',
  search: 'Suchen',
  none: 'Keine Whiteboards',
  /** Die Suche nach Dateien stieß an ihre Grenze; auch in der Bibliothek. */
  truncated: 'Liste gekürzt',
  /** Die Art in der Liste: gehört zu einer Seite der App. */
  page: 'Seite',
  /** Was die Datei enthält, aber nur der Editor zeigt. */
  cards: (count: number) => (count === 1 ? '1 Karte' : `${count} Karten`),
  saved: 'Gespeichert',
  unsaved: 'Nicht gespeichert',
  saveTitle: 'Whiteboard speichern',
  name: 'Name',
  /** Die Rückfrage vor dem Schließen mit Ungespeichertem. */
  question: 'Whiteboard speichern?',
  close: 'Whiteboard schließen',
  /** Warum Speichern oder Öffnen nicht ging; die übrigen Gründe stehen in `failures.file`. */
  reasons: {
    exists: 'Diesen Namen gibt es schon.',
    'folder-not-open': 'Es ist kein Ordner geöffnet.',
    'invalid-name': 'Dieser Name geht nicht.',
    'not-a-whiteboard': 'Die Datei ist kein Whiteboard.',
    'newer-version': 'Die Datei stammt aus einer neueren Version.'
  }
}

export type WhiteboardMessages = typeof whiteboard
