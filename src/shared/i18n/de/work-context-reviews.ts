/** Der Reiter „Reviews“ eines Arbeitsstands (M15, Ticket 76; D49, Clickdummy `reviewOverview`). */
export const workContextReviews = {
  tab: 'Reviews',
  heading: 'Zu prüfen',
  nothing: 'Nichts zu prüfen',
  unlinked: 'Keine Tickets zugeordnet',
  unavailable: 'Kein Prüfstand in diesem Ordner',
  decided: 'Entschieden',
  outcomes: { accepted: 'Abgenommen', returned: 'Zurückgegeben' },
  other: 'Nicht in der Prüfliste',
  missing: 'Quelle fehlt',
  unclear: 'Nicht eindeutig zugeordnet',
  candidates: 'Vorschläge aus verknüpften Features',
  assign: 'Zuordnen',
  assignTicket: (title: string) => `${title} zuordnen`,
  backlog: 'Zur Prüfliste im Backlog',
  /** Auf der Prüfseite: der Weg zurück zum Arbeitsstand. */
  back: (name: string) => `Zurück zu ${name}`,
  backFallback: 'Zurück zum Arbeitsstand',
  lost: 'Der Arbeitsstand ist nicht mehr da'
}
