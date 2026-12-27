import { onScopeDispose, ref, type Ref } from 'vue'

/** Ab hier stehen Liste und Ansicht nebeneinander; dieselbe Breite steht in `phone.css`. */
export function useWide(): Readonly<Ref<boolean>> {
  const query = matchMedia('(min-width: 860px)')
  const wide = ref(query.matches)
  const update = (): void => {
    wide.value = query.matches
  }
  query.addEventListener('change', update)
  onScopeDispose(() => query.removeEventListener('change', update))
  return wide
}
