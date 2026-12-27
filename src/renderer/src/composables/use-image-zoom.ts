import { computed, nextTick, ref, watch, type Ref } from 'vue'
import { observeDocumentSize } from '../preview/document-size'
import type { DocumentImage } from '../preview/document-image'

/** Beim Zoomen bleibt die Bildmitte der bisherigen Ansicht im Blick. */
export function useImageZoom(stage: Readonly<Ref<HTMLElement | null>>, current: () => DocumentImage) {
  const manual = ref<number>()
  const size = ref({ width: 0, height: 0 })
  const width = computed(() => current().element.naturalWidth)
  const height = computed(() => current().element.naturalHeight)
  const scale = computed(
    () => manual.value ?? Math.min(1, size.value.width / width.value, size.value.height / height.value)
  )
  const style = computed(() => ({ width: width.value * scale.value + 'px', height: height.value * scale.value + 'px' }))
  watch(
    stage,
    (element, _, cleanup) => {
      if (!element) return
      function measure() {
        size.value = { width: element!.clientWidth, height: element!.clientHeight }
      }
      measure()
      cleanup(observeDocumentSize(measure, element))
    },
    { flush: 'post' }
  )
  watch(current, () => {
    manual.value = undefined
  })
  async function set(value?: number) {
    const frame = stage.value
    if (!frame) return
    const x = (frame.scrollLeft + frame.clientWidth / 2) / Math.max(frame.scrollWidth, 1)
    const y = (frame.scrollTop + frame.clientHeight / 2) / Math.max(frame.scrollHeight, 1)
    manual.value = value === undefined ? undefined : Math.min(16, Math.max(0.01, value))
    await nextTick()
    frame.scrollLeft = frame.scrollWidth * x - frame.clientWidth / 2
    frame.scrollTop = frame.scrollHeight * y - frame.clientHeight / 2
  }
  function zoom(factor: number) {
    void set(scale.value * factor)
  }

  let drag: { id: number; x: number; y: number } | undefined
  function begin(event: PointerEvent) {
    const frame = stage.value
    if (!frame || event.button !== 0 || !event.isPrimary) return
    drag = { id: event.pointerId, x: event.clientX + frame.scrollLeft, y: event.clientY + frame.scrollTop }
    frame.setPointerCapture(event.pointerId)
  }
  function move(event: PointerEvent) {
    if (!stage.value || !drag || drag.id !== event.pointerId) return
    stage.value.scrollLeft = drag.x - event.clientX
    stage.value.scrollTop = drag.y - event.clientY
  }
  function end() {
    drag = undefined
  }
  return { manual, scale, style, set, zoom, begin, move, end }
}
