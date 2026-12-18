import { computed, watch } from 'vue'
import { isSimplePage } from '../frame/pages'
import { mainArea } from '../frame/workspace-view'
import type { useDialogsStore } from '../stores/dialogs'
import type { useViewStore } from '../stores/view'

type View = Pick<
  ReturnType<typeof useViewStore>,
  'layout' | 'newSessionShown' | 'page' | 'arrangement' | 'detail' | 'activeTerminal' | 'activeReading' | 'navigate'
>

/**
 * Was den Hauptbereich der Umgebung füllt (infrastructure/27): entschieden von `mainArea` in
 * `frame/workspace-view.ts`. Hier bleibt der Beobachter: Der Dialog „Neue Session“ liegt über
 * dem Raster, eine Liste statt des Rasters weicht dafür. Die Ansicht reicht die Stores herein.
 */
export function useMainArea(view: View, dialogs: Pick<ReturnType<typeof useDialogsStore>, 'open'>) {
  const area = computed(() => mainArea(view, dialogs.open?.kind))
  /** Der Dialog „Neue Session“ liegt über dem Raster. */
  const newSessionOpen = computed(() => area.value.newSessionOpen)

  watch(newSessionOpen, (open) => {
    if (open && isSimplePage(view.page)) void view.navigate({ type: 'grid' })
  })

  return {
    newSessionOpen,
    /** Etwas anderes füllt den Hauptbereich statt Raster oder Archiv. */
    fullscreen: computed(() => area.value.fullscreen),
    overviewHidden: computed(() => area.value.overviewHidden),
    showLayout: computed(() => area.value.showLayout),
    /** Die Session des aktiven Feldes, im Session-Baum hervorgehoben. */
    activeContextSessionId: computed(() => area.value.activeContextSessionId)
  }
}
