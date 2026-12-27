/** Die Reiter der Ansicht eines Tickets in der Prüfspalte (`TicketReview.vue`). */
export type ReviewTab = 'overview' | 'changes' | 'notes' | 'runbook'

/**
 * Ob die Entscheidung unter dem Reiter steht: nicht in der geführten Prüfung und nicht in der Übersicht (beide zeigen
 * sie selbst), und nicht, während im Ablauf ein Schritt bearbeitet wird.
 */
export function trailingActions({
  guided,
  tab,
  editingStep
}: {
  guided: boolean
  tab: ReviewTab
  editingStep: boolean | undefined
}): boolean {
  if (guided || tab === 'overview') return false
  return tab !== 'runbook' || !editingStep
}
