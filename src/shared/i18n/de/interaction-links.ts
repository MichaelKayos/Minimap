/** Verknüpfungen der Entscheidungen mit Feature und Ticket (agent-driven-interactions/19, Q44). */
export const interactionLinks = {
  /** Die Gruppe der Verknüpfungen im Kopf des Rahmens, für Vorleser. */
  heading: 'Verknüpft mit',
  link: 'Verknüpfen …',
  pickTitle: 'Mit Ticket oder Feature verknüpfen',
  /** Wie die Verknüpfung entstand: über die Session, die die Entscheidung anlegte, oder im Rahmen. */
  source: { auto: 'automatisch', manual: 'von Hand' },
  unlink: (name: string) => `Verknüpfung mit ${name} lösen`,
  failed: 'Nicht verknüpft',
  /** Ein Ticket als Ziel: „Board #19 Titel“. */
  ticket: (feature: string, number: string, title: string) => `${feature} #${number} ${title}`,
  /** Die Entscheidungen an einem Ticket oder Feature im Board, für Vorleser. */
  atBoard: 'Entscheidungen',
  cancel: 'Abbrechen'
}

export type InteractionLinksMessages = typeof interactionLinks
