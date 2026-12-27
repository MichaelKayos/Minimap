/** Whiteboards zwischen Projekt und Persönlich kopieren und verschieben (whiteboards/07). */
export const whiteboardTransfer = {
  copyMenu: (scope: string) => `Nach „${scope}“ kopieren …`,
  moveMenu: (scope: string) => `Nach „${scope}“ verschieben …`,
  copyTitle: 'Whiteboard kopieren',
  moveTitle: 'Whiteboard verschieben',
  route: (from: string, to: string) => `${from} → ${to}`,
  name: 'Name',
  group: 'Gruppe',
  preview: 'Vorschau im Ziel',
  checking: 'Wird geprüft …',
  replaced: (count: number) => (count === 1 ? '1 Verweis wird neutral' : `${count} Verweise werden neutral`),
  kinds: { file: 'Datei', link: 'Link', session: 'Session' },
  removal: (name: string, scope: string) => `„${name}“ wird aus „${scope}“ entfernt.`,
  copy: 'Kopieren',
  move: 'Verschieben',
  copying: 'Wird kopiert …',
  moving: 'Wird verschoben …',
  cancel: 'Abbrechen',
  close: 'Dialog schließen',
  removeFailed: (name: string, scope: string) => `„${name}“ ließ sich aus „${scope}“ nicht entfernen.`,
  problem: {
    invalid: 'Kein gültiger Dateiname',
    exists: 'Name im Ziel bereits vergeben',
    gone: 'Gruppe nicht mehr vorhanden',
    changed: 'Board inzwischen geändert, Vorschau neu geladen',
    unsaved: 'Ungespeicherte Änderungen am Board'
  }
}

export type WhiteboardTransferMessages = typeof whiteboardTransfer
