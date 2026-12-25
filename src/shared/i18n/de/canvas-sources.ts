/** Verknüpfte Quellen auf einer Canvas: Ticket- und Sessionkarten (whiteboard-canvas/04). */
export const canvasSources = {
  ticket: 'Ticket',
  session: 'Session',
  /** Der Zustand einer Quelle, die die Karte nicht zeigen kann; immer als Wort. */
  state: {
    loading: 'Wird gelesen …',
    moved: 'Verschoben',
    missing: 'Quelle fehlt',
    denied: 'Kein Zugriff'
  },
  openTicket: (title: string) => `Ticket „${title}“ öffnen`,
  openSession: (title: string) => `Session „${title}“ öffnen`,
  /** Eine Session ohne Titel: die ersten Zeichen ihrer ID. */
  untitledSession: (id: string) => `Session ${id}`
}

export type CanvasSourcesMessages = typeof canvasSources
