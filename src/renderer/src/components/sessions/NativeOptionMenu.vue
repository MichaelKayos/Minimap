<script setup lang="ts">
import { nextTick, onMounted, useTemplateRef, watch } from 'vue'
import { menuKey } from '../../menus/menu-keyboard'
import type { OptionItem, OptionKind } from '../../composables/use-native-options'
import type { OptionGroup as Group } from '../../sessions/native-options'
import NativePopover from './NativePopover.vue'
import NativeOptionGroup from './NativeOptionGroup.vue'
const props = defineProps<{
  anchor: HTMLElement
  groups: Group[]
  last: boolean
  wide: boolean
}>()
const emit = defineEmits<{ select: [kind: OptionKind, key: string]; dismiss: []; confirm: []; cancel: [] }>()
const list = useTemplateRef('list')
// Die Knöpfe einer Bestätigung zählen mit, damit die Pfeiltasten sie erreichen.
const buttons = () => Array.from(list.value?.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]') ?? [])
function focus(el: HTMLElement | undefined) {
  el?.focus({ preventScroll: true })
  el?.scrollIntoView?.({ block: 'nearest' })
}
onMounted(() => {
  const rows = buttons()
  focus(props.last ? rows.at(-1) : (rows.find((item) => item.getAttribute('aria-checked') === 'true') ?? rows[0]))
})
function keyboard(event: KeyboardEvent) {
  const rows = buttons()
  const action = menuKey(
    event,
    rows.findIndex((item) => item === document.activeElement),
    rows.length,
    rows.map((row) => row.textContent?.trim() ?? '')
  )
  if (!action) return
  if (action.kind === 'leave') {
    props.anchor.focus()
    emit('dismiss')
  } else if (action.kind === 'focus') {
    event.preventDefault()
    focus(rows[action.index])
  }
}
const pendingKey = () => props.groups.find((group) => group.pending)?.pending
// Wartet eine Wahl, geht der Fokus an „Bestätigen“; danach zurück an ihre Zeile.
watch(pendingKey, async (key, before) => {
  await nextTick()
  const target = key ? '.full-confirmation .confirm' : `[data-option="${before}"]`
  focus(list.value?.querySelector<HTMLElement>(target) ?? undefined)
})
function select(group: Group, item: OptionItem) {
  if (group.locked || item.disabled) return
  emit('select', group.kind, item.key)
  props.anchor.focus({ preventScroll: true })
}
</script>
<template>
  <NativePopover
    class="option-popover"
    :right="!wide"
    :width="wide ? 310 : 232"
    :anchor="anchor"
    @dismiss="emit('dismiss')"
  >
    <div ref="list" role="menu" :aria-label="groups[0]?.title" @keydown="keyboard">
      <NativeOptionGroup
        v-for="group in groups"
        :key="group.kind"
        :group="group"
        @select="select(group, $event)"
        @confirm="emit('confirm')"
        @cancel="emit('cancel')"
        ><slot v-if="group.kind === 'selection'"
      /></NativeOptionGroup>
      <p v-if="groups[0]?.hint">{{ groups[0].hint }}</p>
    </div>
  </NativePopover>
</template>
<style scoped>
p {
  display: block;
  color: var(--composer-label);
  font-size: var(--text-s);
  font-weight: 400;
  line-height: 1.45;
  padding: 8px 9px 4px;
  margin: 5px 0 0;
  border-top: 1px solid var(--composer-edge);
}
[role='group'] + [role='group'] {
  border-top: 1px solid var(--composer-edge);
  margin-top: 5px;
  padding-top: 5px;
}
</style>
