import { shallowRef, watch } from 'vue'
import { useDragStore } from '../stores/drag'

/** Beim Öffnen den Fokus vor dem Einblenden der Session-Auswahl merken. */
export function usePickerOpener() {
  const drag = useDragStore()
  const opener = shallowRef<HTMLElement>()
  watch(
    () => drag.picker,
    (next, previous) => {
      if (next === 'open' && previous === 'closed') {
        opener.value = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
      }
    },
    { flush: 'sync' }
  )
  return opener
}
