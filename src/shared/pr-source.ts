/**
 * Warum eine Plattform aus einer Erweiterung nicht antwortet (ADR 0058, azure-devops/06): die Gründe der Fähigkeit
 * `pull-request-source`. `extension-missing` meint die Erweiterung von `az`; ist die von Minimap aus, gilt `switched-off`.
 */
export const prSourceReasons = [
  'program-missing',
  'extension-missing',
  'signed-out',
  'not-found-or-denied',
  'timeout',
  'cancelled',
  /** Der Ordner hat keine auf diesem Rechner bestätigte Verbindung. */
  'not-connected',
  /** `origin` gehört zu einem anderen Projekt als die Verbindung. */
  'other-project'
] as const

/**
 * Warum Koppeln, Kommentieren oder das Übertragen der Beschreibung nicht ging (azure-devops/10). Bei jedem Grund außer
 * `maybe-written` ist sicher nichts geschrieben; dort blieb eine verwertbare Antwort aus, und erneutes Senden liest nach.
 */
export const prInteractionReasons = [
  ...prSourceReasons,
  'stale',
  'conflict',
  'missing',
  'invalid',
  'forbidden',
  /** Die Beschreibung ist länger, als die Plattform annimmt. */
  'too-long',
  'maybe-written'
] as const

/**
 * Warum Veröffentlichen oder Merge nicht ging (azure-devops/11). Bei `merge-pending` ist der Merge beim Dienst noch nicht
 * abgeschlossen; ein neuer Versuch liest zuerst nach. `title-too-long`: Der Dienst kürzte den Titel sonst still.
 */
export const prMergeReasons = [...prInteractionReasons, 'blocked', 'merge-pending', 'title-too-long'] as const
