/**
 * Was ein Entwurf der Anbieter abschaltet (app-rahmen/86, Entscheidung 4): Installationen, die gespeichert noch an
 * sind. Reine Logik ohne Vue; die Seite fragt danach in der Zeile der Installation.
 */
import type { ProviderPreferences, SavePreferences } from '../../../shared/provider-settings'

type Draft = Pick<SavePreferences, 'disabled'>
type Stored = Pick<ProviderPreferences, 'disabled'> | undefined

/** Die Installationen, die der Entwurf abschaltet und die gespeichert noch an sind, in seiner Reihenfolge. */
export function newlyDisabled(draft: Draft, stored: Stored): Draft['disabled'] {
  if (!stored) return []
  return draft.disabled.filter((id) => !stored.disabled.includes(id))
}

/** Ob der Entwurf etwas abschaltet: eine Installation, die gespeichert noch an ist. */
export function disables(draft: Draft, stored: Stored): boolean {
  return newlyDisabled(draft, stored).length > 0
}

/**
 * Der Entwurf ohne das unbestätigte Abschalten (Review app-rahmen/86): Was gespeichert an ist, bleibt an; jede andere
 * Änderung bleibt, wie sie ist. Für „Abbrechen“ auf die Rückfrage und für das Verlassen bei offener Rückfrage.
 */
export function withoutDisabling<T extends Draft>(draft: T, stored: Stored): T {
  if (!stored) return draft
  const disabled = draft.disabled.filter((id) => stored.disabled.includes(id))
  return { ...draft, disabled }
}
