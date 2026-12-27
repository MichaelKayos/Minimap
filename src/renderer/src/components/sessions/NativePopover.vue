<script setup lang="ts">
import { onMounted, onScopeDispose, useTemplateRef } from 'vue'
import { useOverlay } from '../../composables/use-overlay'
import { useDomEvent } from '../../composables/use-dom-event'

const props = defineProps<{ anchor?: HTMLElement | undefined; width: number; right?: boolean }>()
const panel = useTemplateRef('panel')
const emit = defineEmits<{ dismiss: [] }>()
useOverlay('menu', () => !!props.anchor)
function outside(event: Event) {
  const target = event.target
  if (!props.anchor || !(target instanceof Node) || props.anchor.contains(target) || panel.value?.contains(target))
    return
  emit('dismiss')
}
useDomEvent('document', 'pointerdown', outside, { capture: true })
useDomEvent('document', 'focusin', outside)
function close() {
  emit('dismiss')
  props.anchor?.focus({ preventScroll: true })
}
let observer: ResizeObserver | undefined

// Die gemeinsame Unterkante bleibt auch beim Wechsel der Listen am Eingabefeld.
function place() {
  const box = panel.value
  const anchor = props.anchor ?? box?.closest('form')
  if (!box || !anchor) return
  const chat = anchor.closest('.native-chat')
  if (!chat) return
  const area = chat.getBoundingClientRect()
  const form = anchor.closest('form')
  const composer = form ?? chat.querySelector('footer form')
  const bounds = composer?.getBoundingClientRect() ?? area
  const inset = composer ? 0 : 8
  const width = Math.min(props.width, Math.max(0, bounds.width - 2 * inset))
  box.style.width = `${width}px`
  box.style.left = `${props.right ? bounds.right - inset - width : bounds.left + inset}px`
  const header = chat.querySelector(':scope > header')?.getBoundingClientRect().bottom ?? area.top
  if (form) {
    box.style.bottom = `${window.innerHeight - bounds.top + 6}px`
    box.style.maxHeight = `${Math.max(0, bounds.top - header - 12)}px`
  } else {
    box.style.top = `${header + 6}px`
    box.style.maxHeight = `${Math.max(0, area.bottom - header - 12)}px`
  }
}
onMounted(() => {
  const box = panel.value
  if (!box) return
  place()
  if (box.isConnected) box.showPopover?.()
  if (typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver(place)
  const anchor = props.anchor ?? box
  for (const target of [anchor.closest('form'), anchor.closest('.native-chat')]) if (target) observer.observe(target)
})
onScopeDispose(() => observer?.disconnect())
useDomEvent('window', 'resize', place)
useDomEvent('document', 'scroll', place, { capture: true })
</script>
<template>
  <section ref="panel" class="native-popover" popover="manual" @keydown.esc.stop.prevent="close"><slot /></section>
</template>
<style scoped>
.native-popover {
  position: fixed;
  inset: auto;
  box-sizing: border-box;
  margin: 0;
  color: var(--text);
  border: 1px solid var(--composer-edge);
  border-radius: var(--radius-m);
  background: var(--composer-background);
  padding: 6px;
  overflow: auto;
  overscroll-behavior: contain;
  font-size: var(--text-m);
}
.native-popover :deep([role='option']),
.native-popover :deep([role='menuitemradio']) {
  margin-bottom: 2px;
}
</style>
