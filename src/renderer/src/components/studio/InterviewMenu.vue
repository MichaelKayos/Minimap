<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue'
import { useDomEvent } from '../../composables/use-dom-event'
import { useOverlay } from '../../composables/use-overlay'
import { menuKey } from '../../menus/menu-keyboard'
defineProps<{ label: string }>()
const trigger = useTemplateRef('trigger')
const menu = useTemplateRef('menu')
const visible = ref(false)
const position = ref({ left: '0px', top: '0px' })
useOverlay('menu', () => visible.value)
function buttons() {
  return [...(menu.value?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
}
function close() {
  visible.value = false
  trigger.value?.focus({ preventScroll: true })
}
async function toggle() {
  if (visible.value) return close()
  visible.value = true
  await nextTick()
  const rect = trigger.value?.getBoundingClientRect()
  const popup = menu.value?.getBoundingClientRect()
  if (!rect || !popup) return
  const top = rect.bottom + popup.height + 8 < window.innerHeight ? rect.bottom + 4 : rect.top - popup.height - 4
  position.value = {
    left: Math.max(4, Math.min(rect.left, window.innerWidth - popup.width - 4)) + 'px',
    top: Math.max(4, top) + 'px'
  }
  buttons()[0]?.focus({ preventScroll: true })
}
function switchColumn(event: KeyboardEvent) {
  const current = document.activeElement
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    const sibling = event.key === 'ArrowRight' ? current?.nextElementSibling : current?.previousElementSibling
    if (sibling instanceof HTMLButtonElement) {
      event.preventDefault()
      sibling.focus()
      return true
    }
  }
  return false
}
function move(event: KeyboardEvent) {
  if (switchColumn(event)) return
  const side = document.activeElement?.getAttribute('role') === 'menuitemcheckbox'
  const list = buttons().filter((button) => (button.getAttribute('role') === 'menuitemcheckbox') === side)
  const action = menuKey(
    event,
    list.findIndex((el) => el === document.activeElement),
    list.length,
    list.map((el) => el.textContent?.trim() ?? '')
  )
  if (!action) return
  event.preventDefault()
  if (action.kind === 'focus') list[action.index]?.focus()
  else close()
}
function outside(event: PointerEvent) {
  if (!(event.target instanceof Node)) return
  if (!menu.value?.contains(event.target) && !trigger.value?.contains(event.target)) visible.value = false
}
useDomEvent('window', 'pointerdown', outside, { capture: true })
useDomEvent('window', 'resize', () => {
  visible.value = false
})
useDomEvent('window', 'blur', () => {
  visible.value = false
})
</script>
<template>
  <button ref="trigger" class="trigger" type="button" aria-haspopup="menu" :aria-expanded="visible" @click="toggle">
    <slot name="trigger" />
  </button>
  <Teleport to="body">
    <div
      v-if="visible"
      ref="menu"
      role="menu"
      class="picker"
      :aria-label="label"
      :style="position"
      @keydown.stop="move"
      @click.capture="close"
    >
      <slot />
    </div>
  </Teleport>
</template>
<style scoped>
.trigger {
  display: inline-flex;
  align-items: center;
  text-align: left;
  gap: 6px;
  border: 0;
  background: none;
  color: inherit;
  padding: 5px 0;
  cursor: pointer;
}
.trigger:hover {
  color: var(--accent);
}
.picker {
  position: fixed;
  z-index: 60;
  min-width: min(246px, 94vw);
  max-width: 94vw;
  max-height: calc(100vh - 16px);
  overflow: auto;
  padding: 5px;
  background: var(--surface);
  color: var(--text);
  border-radius: var(--radius-m);
  border: 1px solid var(--line);
  font-size: var(--text-m);
}
.picker :deep(button) {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  text-align: left;
  color: inherit;
  background: transparent;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}
.picker :deep(button:hover),
.picker :deep(button:focus-visible) {
  background: var(--hover);
}
</style>
