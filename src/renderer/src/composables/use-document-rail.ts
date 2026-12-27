import { computed, ref } from 'vue'
import { closedRail, initialRail, measuredRail, railOpen as isRailOpen, toggledRail } from '../preview/document-rail'

interface DocumentRailInputs {
  /** Die Vorschau zeigt das Dokument (es gibt HTML). */
  reading: () => boolean
  /** Das Dokument hat Überschriften für die Gliederung. */
  available: () => boolean
}

/**
 * Der Stand der Leiste neben einem Dokument (aus DocumentLayout.vue gezogen, infrastructure/27); die
 * Übergänge stehen in `preview/document-rail.ts`. Wer umschaltet, misst vorher selbst neu: Nach
 * einem Größenwechsel kann die Taste vor dem nächsten ResizeObserver-Bild eintreffen.
 */
export function useDocumentRail(inputs: DocumentRailInputs) {
  const state = ref(initialRail)
  const railOpen = computed(() => isRailOpen(state.value, inputs.reading(), inputs.available()))
  const review = computed({
    get: () => state.value.review,
    set: (review: boolean) => (state.value = { ...state.value, review })
  })
  const overlay = computed({
    get: () => state.value.overlay,
    set: (overlay: boolean) => (state.value = { ...state.value, overlay })
  })

  return {
    review,
    wide: computed(() => state.value.wide),
    overlay,
    railOpen,
    expanded: computed(() => railOpen.value && !state.value.review),
    reviewOpen: computed(() => railOpen.value && state.value.review),
    /** Breit ab 900 Pixel; lang ab drei Überschriften und zwei Bildschirmhöhen. */
    measured: (wide: boolean, long: boolean) => void (state.value = measuredRail(state.value, wide, long)),
    toggle: (showReviews = false) => void (state.value = toggledRail(state.value, showReviews, railOpen.value)),
    closeRail: () => void (state.value = closedRail(state.value))
  }
}
