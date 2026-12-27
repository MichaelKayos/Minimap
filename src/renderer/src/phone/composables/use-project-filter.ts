import { computed, type Ref, type WritableComputedRef } from 'vue'

/** Das gewählte Projekt, solange die Liste es noch nennt. Fällt es weg, gelten wieder alle statt einer leeren Liste. */
export function useProjectFilter(names: () => string[], chosen: Ref<string>): WritableComputedRef<string> {
  return computed({
    get: () => (names().includes(chosen.value) ? chosen.value : ''),
    set: (name) => (chosen.value = name)
  })
}
