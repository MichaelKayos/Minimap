/** Arbeitsstände und Worktrees (M15, Ticket 75; Clickdummy Weg 02): Zuordnung und Arbeitskopie. */
export const workContextAssignments = {
  /** Im Editor eines Stands: seine Arbeitskopien. */
  checkouts: 'Worktrees',
  noCheckouts: 'Keine Arbeitskopie verknüpft',
  checkout: 'Arbeitskopie',
  assignCheckout: 'Arbeitskopien zuordnen',
  /** In der Ansicht eines Worktrees: seine Stände. */
  contexts: 'Verknüpfte Arbeitsstände',
  noContexts: 'Kein Arbeitsstand zugeordnet',
  context: 'Arbeitsstand',
  assign: 'Zuordnen',
  unassign: (name: string) => `Zuordnung zu ${name} aufheben`,
  statuses: { present: 'Vorhanden', missing: 'Fehlt', replaced: 'Ersetzt', unknown: 'Nicht prüfbar' },
  /** Die Arbeitskopie des Fensters, nur durch ausdrückliche Wahl gewechselt. */
  current: 'Aktuelle Arbeitskopie',
  currentShort: 'Aktuell',
  choose: 'Als Arbeitskopie wählen',
  /** Am Eingabefeld: wohin die Session schreibt und, wenn abweichend, die aktuelle Arbeitskopie. */
  sessionIn: 'Session in',
  currentAt: 'Aktuelle Arbeitskopie:'
}
