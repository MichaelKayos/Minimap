import type { CanvasSourcesMessages } from '../de/canvas-sources'

/** Linked sources on a canvas: ticket and session cards (whiteboard-canvas/04). */
export const canvasSources: CanvasSourcesMessages = {
  ticket: 'Ticket',
  session: 'Session',
  state: {
    loading: 'Loading …',
    moved: 'Moved',
    missing: 'Source missing',
    denied: 'No access'
  },
  openTicket: (title: string) => `Open ticket “${title}”`,
  openSession: (title: string) => `Open session “${title}”`,
  untitledSession: (id: string) => `Session ${id}`
}
