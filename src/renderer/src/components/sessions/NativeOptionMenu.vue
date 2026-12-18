<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'
import { Check } from '@lucide/vue'
import { menuKey } from '../../menus/menu-keyboard'
import type { OptionItem, OptionKind } from '../../composables/use-native-options'
import NativePopover from './NativePopover.vue'
type Group = {
  kind: OptionKind
  title: string
  selected: string
  items: OptionItem[]
  locked: boolean
  hint: string | undefined
}
const props = defineProps<{
  anchor: HTMLElement
  groups: Group[]
  last: boolean
  wide: boolean
}>()
const emit = defineEmits<{ select: [kind: OptionKind, key: string]; dismiss: [] }>()
const list = useTemplateRef('list')
const buttons = () => Array.from(list.value?.querySelectorAll<HTMLButtonElement>('button') ?? [])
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
    props.groups.flatMap((group) => group.items.map((item) => item.label))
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
      <div v-for="group in groups" :key="group.kind" role="group" :aria-label="group.title">
        <strong><slot v-if="group.kind === 'selection'" />{{ group.title }}</strong>
        <button
          v-for="item in group.items"
          :key="item.key"
          :data-option="item.key"
          type="button"
          class="button quiet"
          role="menuitemradio"
          tabindex="-1"
          :aria-checked="group.selected === item.key"
          :aria-disabled="group.locked || !!item.disabled"
          @click="select(group, item)"
        >
          <span>{{ item.label }}<small v-if="item.detail">{{ item.detail }}</small></span>
          <Check v-if="group.selected === item.key" aria-hidden="true" />
        </button>
      </div>
      <p v-if="groups[0]?.hint">{{ groups[0].hint }}</p>
    </div>
  </NativePopover>
</template>
<style scoped>
strong,
p,
small {
  display: block;
  color: var(--composer-label);
  font-size: var(--text-s);
  font-weight: 400;
  line-height: 1.45;
}
strong {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 4px 9px 6px;
}
[role='group'] + [role='group'] {
  border-top: 1px solid var(--composer-edge);
  margin-top: 5px;
  padding-top: 5px;
}
p {
  padding: 8px 9px 4px;
  margin: 5px 0 0;
  border-top: 1px solid var(--composer-edge);
}
.button.quiet {
  display: flex;
  width: 100%;
  min-height: 32px;
  justify-content: space-between;
  white-space: normal;
  overflow-wrap: anywhere;
  text-align: left;
  padding: 6px 8px;
  color: var(--text);
  line-height: 1.4;
  outline-offset: -2px;
}
.button[aria-checked='true'] {
  background: var(--composer-control);
}
.button[aria-disabled='false']:hover {
  background: var(--hover);
}
small {
  margin-top: 2px;
}
</style>
