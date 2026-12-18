/**
 * Reine Regeln für den Knopf „Nachricht vorschlagen“ am Commit-Feld
 * (git-integration/07, I10): wann er aktiv ist, warum nicht als geschlossener
 * Grund und welche Zeile die Rückfrage vor dem Ersetzen nennt.
 */

type SuggestBlockReason = 'claude-unavailable' | 'claude-pending' | 'no-staged' | 'busy'

interface SuggestFacts {
  staged: number
  claudeBlock: 'claudeUnavailable' | 'claudePending' | undefined
  commitBusy: boolean
  suggesting: boolean
}

/**
 * Warum „Nachricht vorschlagen“ gerade nicht geht, oder `undefined`, wenn der
 * Knopf aktiv ist. Solange ein Vorschlag läuft, bleibt der Knopf zum Abbrechen
 * aktiv.
 */
export function suggestBlockReason({
  staged,
  claudeBlock,
  commitBusy,
  suggesting
}: SuggestFacts): SuggestBlockReason | undefined {
  if (suggesting) return undefined
  if (claudeBlock === 'claudeUnavailable') return 'claude-unavailable'
  if (claudeBlock === 'claudePending') return 'claude-pending'
  if (staged <= 0) return 'no-staged'
  if (commitBusy) return 'busy'
  return undefined
}

/** Die erste nicht leere Zeile der vorhandenen Nachricht für die Rückfrage „Nachricht ersetzen?“. */
export function firstLineOf(message: string): string {
  return (
    message
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line !== '') ?? ''
  )
}
