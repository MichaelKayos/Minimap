import type { WhiteboardMessages } from '../de/whiteboard'

/** Das Whiteboard: über der App (app-whiteboards/02) und als leere Fläche (app-whiteboards/05). */
export const whiteboard: WhiteboardMessages = {
  overApp: 'Draw on the app',
  create: 'New whiteboard',
  board: 'Whiteboard',
  tools: { laser: 'Laser pointer', pen: 'Pen', arrow: 'Arrow' },
  inks: { white: 'White', blue: 'Blue', yellow: 'Yellow', red: 'Red' },
  note: 'Note',
  deleteNote: 'Delete note',
  undo: 'Undo',
  clear: 'Clear all',
  open: 'Open whiteboard',
  openInEditor: 'Open in editor',
  search: 'Search',
  none: 'No whiteboards',
  truncated: 'List truncated',
  page: 'Page',
  cards: (count) => (count === 1 ? '1 card' : `${count} cards`),
  saved: 'Saved',
  unsaved: 'Not saved',
  saveTitle: 'Save whiteboard',
  name: 'Name',
  question: 'Save whiteboard?',
  close: 'Close whiteboard',
  reasons: {
    exists: 'This name already exists.',
    'folder-not-open': 'No folder is open.',
    'invalid-name': 'This name cannot be used.',
    'not-a-whiteboard': 'The file is not a whiteboard.',
    'newer-version': 'The file comes from a newer version.'
  }
}
