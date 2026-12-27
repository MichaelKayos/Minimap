import { ref, type Ref } from 'vue'
import { useKeys } from './use-keys'

export function useNativeFind(
  history: Readonly<Ref<HTMLElement | null>>,
  canFind: Readonly<Ref<boolean>>,
  search: Readonly<Ref<{ focus: () => void } | null>>,
  findButton: Readonly<Ref<HTMLElement | null>>
) {
  const searching = ref(false)
  let previousFocus: HTMLElement | undefined
  function closeFind() {
    searching.value = false
    const previous = previousFocus?.isConnected ? previousFocus : findButton.value
    previous?.focus({ preventScroll: true })
  }
  function find() {
    if (searching.value) return search.value?.focus()
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
    searching.value = true
  }
  /** Der Knopf „Suchen“: schließt die offene Suche und öffnet sie sonst. */
  function toggleFind() {
    if (searching.value) closeFind()
    else find()
  }
  useKeys(
    {
      'native-find': ({ target }) => {
        if (!canFind.value || !(target instanceof Node) || !history.value?.parentElement?.contains(target)) return false
        find()
      }
    },
    { capture: true }
  )

  return { searching, closeFind, toggleFind }
}
