import { computed } from 'vue'
import { usePhone } from './use-phone'

/**
 * Das gewählte Projekt in einer Liste. Es gilt, solange die Liste es nennt oder es am Rechner offen ist; sonst gelten
 * alle statt einer leeren Liste. `names`: was zur Wahl steht, mit ihm.
 */
export function useProjectFilter(listed: () => string[]) {
  const { project: chosen, projects } = usePhone()
  const names = computed(() => {
    const all = listed()
    const { value } = chosen
    const added = !all.includes(value) && projects.open.value.some(({ name }) => name === value)
    return added ? [...all, value].sort((a, b) => a.localeCompare(b)) : all
  })
  const project = computed({
    get: () => (names.value.includes(chosen.value) ? chosen.value : ''),
    set: (name) => (chosen.value = name)
  })
  return { project, names }
}
