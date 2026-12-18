import { computed, nextTick, ref } from 'vue'
import type { NativeDraft } from '../../../shared/contract/native'
import { addReference } from '../sessions/native-references'

type Reference = NativeDraft['references'][number]

/** Wohin der Fokus nach dem Review geht und was beim Öffnen weicht; der Chat reicht Felder und Suche herein. */
interface ReviewServices {
  /** Die Suche im Verlauf schließt, solange eine Zeile geprüft wird. */
  stopSearch: () => void
  focusField: () => void
  focusHistory: () => void
}

/**
 * Das Review einer Zeile im nativen Chat (infrastructure/27): `inspect` öffnet es für eine Zeile und
 * merkt sich den Auslöser. Beim Verlassen kann eine Zeile als Verweis in den Entwurf; ist die
 * Liste voll, bleibt das Review offen (`referenceFull`). Danach geht der Fokus ins Eingabefeld,
 * sonst zurück zum Auslöser oder in den Verlauf.
 */
export function useNativeReview(references: () => Reference[], services: ReviewServices) {
  const reviewing = ref<number>()
  const referenceFull = ref(false)
  const reviewOpen = computed(() => reviewing.value !== undefined)
  let returnTo: HTMLElement | undefined

  function inspect(sequence: number, trigger: HTMLElement) {
    services.stopSearch()
    referenceFull.value = false
    returnTo = trigger
    reviewing.value = sequence
  }

  async function leaveReview(line?: Reference) {
    if (line && !addReference(references(), line)) {
      referenceFull.value = true
      return
    }
    reviewing.value = undefined
    await nextTick()
    if (line) services.focusField()
    else if (returnTo?.isConnected) returnTo.focus()
    else services.focusHistory()
  }

  return { reviewing, reviewOpen, referenceFull, inspect, leaveReview }
}
