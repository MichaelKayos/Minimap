/** Hält ein Gespräch am Ende, solange man dort liest: bei neuen Nachrichten, mit der Tastatur und beim Drehen. */
import { nextTick, onBeforeUnmount, onMounted, watch, type Ref } from 'vue'
import { isAtEnd } from '../../sessions/reading'

/** `changed`: Wechselt der Wert, kam etwas dazu. Die Rückgabe gehört an `scroll`. */
export function useFollowEnd(content: Readonly<Ref<{ $el: HTMLElement } | null>>, changed: () => unknown): () => void {
  let atEnd = true
  let height = 0
  const toEnd = (): void => {
    const box = content.value?.$el
    if (box && atEnd) box.scrollTop = box.scrollHeight
  }
  const observer = new ResizeObserver(() => {
    height = content.value?.$el.clientHeight ?? 0
    toEnd()
  })
  onMounted(() => {
    if (content.value) observer.observe(content.value.$el)
  })
  onBeforeUnmount(() => observer.disconnect())
  watch(changed, async () => {
    await nextTick()
    toEnd()
  })
  return () => {
    const box = content.value?.$el
    // Wird der Verlauf niedriger, rollt der Browser von selbst; wo jemand liest, ändert das nicht.
    if (box && (!height || height === box.clientHeight)) atEnd = isAtEnd(box)
  }
}
