/** Übergabe einer Entscheidung an einen Agenten der Inbox (agent-driven-interactions/21, Q29). */
export const interactionHandover = {
  open: 'Übergeben …',
  title: 'Entscheidung übergeben',
  recipient: 'Empfänger',
  recipientName: (name: string, agent: string) => `${name} (${agent})`,
  noRecipients: 'Kein Agent erreichbar',
  loading: 'Lädt …',
  target: 'Ziel',
  versionHeading: 'Fassung',
  version: (version: number) => `Version ${version}`,
  rights: 'Rechte',
  right: { read: 'Stand lesen', receive: 'Antworten empfangen', revise: 'Neue Fassung', close: 'Schließen' },
  released: 'Endende Freigaben',
  grant: { files: 'Dateikopien', network: 'Netz', live: 'Live-Übertragung' },
  outstanding: 'Offene Zustellungen',
  outstandingItem: (sequence: number) => `Ereignis ${sequence}`,
  none: 'Keine',
  carry: 'Offene Zustellungen mitgeben',
  confirm: 'Übergeben',
  cancel: 'Abbrechen',
  done: (name: string) => `Übergeben an ${name}`,
  noticeFailed: 'Übergeben, Nachricht nicht zugestellt',
  failed: {
    unavailable: 'Inbox nicht verfügbar',
    conflict: 'Stand geändert',
    closed: 'Entscheidung erledigt',
    other: 'Nicht übergeben'
  },
  /** Die Nachricht `handoff` an den Empfänger in der Inbox; Abschnitte nach `inbox.handoffHeadings`. */
  notice: {
    title: (name: string) => `Entscheidung übergeben: ${name}`,
    goal: (name: string) => `Die Entscheidung „${name}“ weiterführen.`,
    source: (id: string, version: number) => `Interaktion ${id}, Version ${version}`,
    decisions: (from: string) => `Übergeben von ${from}. Neue Antworten gehen nur an dich.`,
    artifacts: 'Keine',
    questions: (carried: number) => (carried === 0 ? 'Keine' : `${carried} offene Zustellungen mitgegeben`),
    nextStep: (id: string) => `wait_for_response mit interactionId ${id} aufrufen.`
  }
}

export type InteractionHandoverMessages = typeof interactionHandover
