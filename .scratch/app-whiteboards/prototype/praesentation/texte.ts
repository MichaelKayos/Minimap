/** Die Texte des Entwurfs; beim Bau ziehen sie in den Katalog (`src/shared/i18n/de/` und `en/`). */
import { useClickdummy } from '@clickdummy/kit'

const de = {
  overApp: 'Auf der App zeichnen',
  create: 'Neues Whiteboard',
  board: 'Whiteboard',
  tools: { laser: 'Laserpointer', pen: 'Stift', arrow: 'Pfeil' },
  colors: ['Weiß', 'Blau', 'Gelb', 'Rot'],
  note: 'Notiz',
  deleteNote: 'Notiz löschen',
  undo: 'Rückgängig',
  clear: 'Alles löschen',
  save: 'Speichern',
  saved: 'Gespeichert',
  unsaved: 'Nicht gespeichert',
  open: 'Whiteboard öffnen',
  search: 'Suchen',
  none: 'Keine Whiteboards',
  page: 'Seite',
  location: 'Whiteboards',
  close: 'Whiteboard schließen',
  saveTitle: 'Whiteboard speichern',
  name: 'Name',
  cancel: 'Abbrechen',
  discard: 'Verwerfen',
  question: 'Whiteboard speichern?'
}

const en: typeof de = {
  overApp: 'Draw on the app',
  create: 'New whiteboard',
  board: 'Whiteboard',
  tools: { laser: 'Laser pointer', pen: 'Pen', arrow: 'Arrow' },
  colors: ['White', 'Blue', 'Yellow', 'Red'],
  note: 'Note',
  deleteNote: 'Delete note',
  undo: 'Undo',
  clear: 'Clear all',
  save: 'Save',
  saved: 'Saved',
  unsaved: 'Not saved',
  open: 'Open whiteboard',
  search: 'Search',
  none: 'No whiteboards',
  page: 'Page',
  location: 'Whiteboards',
  close: 'Close whiteboard',
  saveTitle: 'Save whiteboard',
  name: 'Name',
  cancel: 'Cancel',
  discard: 'Discard',
  question: 'Save whiteboard?'
}

export const useTexts = (): typeof de => (useClickdummy().language === 'en' ? en : de)
