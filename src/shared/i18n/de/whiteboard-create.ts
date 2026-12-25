/** „Neues Whiteboard“: Dialog und Auslöser (whiteboard-canvas/02). */
export const whiteboardCreate = {
  open: 'Neues Whiteboard',
  openMore: 'Neues Whiteboard …',
  title: 'Neues Whiteboard',
  name: 'Name',
  target: 'Ziel',
  group: 'Gruppe',
  template: 'Vorlage',
  blank: 'Leeres Whiteboard',
  placeholders: (count: number) => (count === 1 ? '1 Platzhalter' : `${count} Platzhalter`),
  create: 'Erstellen',
  creating: 'Wird erstellt …',
  cancel: 'Abbrechen',
  close: 'Dialog schließen',
  withoutGroup: (name: string, reason: string) => `„${name}“ ohne Gruppe: ${reason}`,
  problem: {
    invalid: 'Kein gültiger Dateiname',
    exists: 'Name bereits vergeben',
    changed: 'Vorlage oder Verweise geändert, Vorschau neu geladen'
  }
}

export type WhiteboardCreateMessages = typeof whiteboardCreate
