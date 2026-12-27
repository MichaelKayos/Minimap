/** Zählt Tickets, die nicht geschlossen sind; geteilt von Haupt- und Renderer-Teil. */
export const openTickets = (tickets: readonly { readonly status: string }[]): number =>
  tickets.filter(({ status }) => status !== 'resolved' && status !== 'archived' && status !== 'wontfix').length
