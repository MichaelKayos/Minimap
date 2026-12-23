import type { InteractionLinksMessages } from '../de/interaction-links'

/** Verknüpfungen der Entscheidungen mit Feature und Ticket (agent-driven-interactions/19, Q44). */
export const interactionLinks: InteractionLinksMessages = {
  heading: 'Linked to',
  link: 'Link …',
  pickTitle: 'Link to ticket or feature',
  source: { auto: 'automatic', manual: 'manual' },
  unlink: (name: string) => `Unlink ${name}`,
  failed: 'Not linked',
  ticket: (feature: string, number: string, title: string) => `${feature} #${number} ${title}`,
  atBoard: 'Decisions',
  cancel: 'Cancel'
}
