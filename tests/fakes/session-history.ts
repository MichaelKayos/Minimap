import type { HistoryEntry } from '@src/shared/session'

/** Ein Verlauf aus Nachrichten des Agenten. */
export const said = (...texts: string[]): HistoryEntry[] =>
  texts.map((text) => ({ kind: 'message', role: 'assistant', text }))
