import { computed, ref, type Ref } from 'vue'
import { useSettingsStore } from '../stores/settings'

const clamp = (percent: number) => Math.max(20, Math.min(80, Math.round(percent)))

/** Gemerkt wird der Anteil des Editors. Der Trenner beschreibt die erste sichtbare Seite. */
export function useDocumentDivider(
  group: Readonly<Ref<HTMLElement | null>>,
  vertical: Readonly<Ref<boolean>>,
  swapped: Readonly<Ref<boolean>>
) {
  const settings = useSettingsStore()
  const draft = ref<number>()
  const invert = (value: number) => (swapped.value ? 100 - value : value)
  const share = computed(() => draft.value ?? invert(settings.values.markdownShare))
  let pointer: number | undefined

  function set(value: number) {
    settings.set('markdownShare', invert(clamp(value)))
  }
  function key(event: KeyboardEvent) {
    const less = vertical.value ? 'ArrowLeft' : 'ArrowUp'
    const more = vertical.value ? 'ArrowRight' : 'ArrowDown'
    const values: Record<string, number> = {
      Home: 20,
      End: 80,
      Enter: 50,
      [less]: share.value - 5,
      [more]: share.value + 5
    }
    const value = values[event.key]
    if (typeof value !== 'number') return
    event.preventDefault()
    event.stopPropagation()
    set(value)
  }
  function begin(event: PointerEvent) {
    if (event.button !== 0 || pointer !== undefined) return
    const handle = event.currentTarget
    if (!(handle instanceof HTMLElement)) return
    handle.setPointerCapture(event.pointerId)
    pointer = event.pointerId
  }
  function move(event: PointerEvent) {
    if (event.pointerId !== pointer || !group.value) return
    const box = group.value.getBoundingClientRect()
    const size = vertical.value ? box.width : box.height
    const offset = vertical.value ? event.clientX - box.left : event.clientY - box.top
    if (size > 0) draft.value = clamp((100 * offset) / size)
  }
  function cancel() {
    pointer = undefined
    draft.value = undefined
  }
  function finish(event: PointerEvent) {
    if (event.pointerId !== pointer) return
    if (draft.value !== undefined) set(draft.value)
    cancel()
  }
  return { share, key, set, begin, move, finish, cancel }
}
