<script setup lang="ts">
/**
 * „Neues Ticket ▾“: ein geteilter Knopf. Links legt er ein Ticket an, der Pfeil
 * öffnet ein kleines Menü mit „Neuer Bug“. Mit `light` ist er der eine helle
 * Knopf der Ansicht; bei offenen Details gibt er das Licht ab (One Light).
 */
import { nextTick, ref, useId, watch } from 'vue'
import { useMessages } from '../../i18n'
import AppIcon from '../AppIcon.vue'
import { menuKey, menuToggleKey } from './menu-keys'
import { usePopupMenu } from './popup-menu'

const props = defineProps<{ light: boolean; disabled: boolean }>()
const emit = defineEmits<{ ticket: []; bug: [] }>()
const t = useMessages()
const menuId = useId()

const root = ref<HTMLElement>()
const toggle = ref<HTMLButtonElement>()
const item = ref<HTMLButtonElement>()
const { open, hide } = usePopupMenu(root, toggle)

async function show(focusFirst: boolean): Promise<void> {
  open.value = true
  await nextTick()
  if (focusFirst) item.value?.focus()
}

function choose(): void {
  hide(true)
  emit('bug')
}

/* Am Knopf öffnen Pfeil runter, Enter und Leertaste beim Eintrag; Pfeil hoch tut hier nichts. */
function onToggleKey(event: KeyboardEvent): void {
  if (menuToggleKey(event.key) !== 'current') return
  event.preventDefault()
  void show(true)
}

function onMenuKey(event: KeyboardEvent): void {
  const action = menuKey(event, 0, 1)
  if (!action) return
  if (action.kind === 'leave') return hide(false)
  // Ein Eintrag: Pfeile, Pos1 und Ende lassen ihm den Fokus.
  event.preventDefault()
  if (action.kind === 'close') {
    event.stopPropagation()
    hide(true)
  }
}

watch(() => props.disabled, (now) => now && hide(false))
</script>

<template>
  <div ref="root" class="new-split" :class="{ light }">
    <button
      type="button"
      class="button main"
      :class="{ primary: light }"
      :disabled="disabled"
      :title="t.workflow.board.shortcut(t.workflow.board.newTicket, 'N')"
      aria-keyshortcuts="N"
      @click="emit('ticket')"
    >
      <AppIcon name="plus" /> {{ t.workflow.board.newTicket }}
    </button>
    <button
      ref="toggle"
      type="button"
      class="button more"
      :class="{ primary: light }"
      :disabled="disabled"
      :aria-label="t.workflow.board.moreNew"
      :title="t.workflow.board.moreNew"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="open ? menuId : undefined"
      @click="open ? hide(false) : show(false)"
      @keydown="onToggleKey"
    >
      <AppIcon name="right" class="chevron" />
    </button>
    <div v-if="open" :id="menuId" class="menu" role="menu" @keydown="onMenuKey">
      <button ref="item" type="button" role="menuitem" class="menu-item" @click="choose">
        <AppIcon name="bug" /> {{ t.workflow.board.newBug }}
      </button>
    </div>
  </div>
</template>

<style scoped>
/* Zwei Knöpfe als einer: gemeinsame Kante in der Mitte, außen die runden Ecken. */
.new-split {
  position: relative;
  display: inline-flex;
}

.new-split .main {
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}

.new-split .more {
  width: 30px;
  padding: 0;
  margin-left: -1px;
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
}

/* Die Trennlinie im hellen Knopf: dunkle Tinte, schwach. */
.new-split.light .more {
  border-left-color: color-mix(in srgb, currentColor 30%, transparent);
}

.new-split .main:focus-visible,
.new-split .more:focus-visible {
  position: relative;
  z-index: 1;
}

.chevron {
  width: 14px;
  height: 14px;
  transform: rotate(90deg);
}

.menu {
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  z-index: 5;
  display: flex;
  flex-direction: column;
  min-width: 100%;
  padding: 4px;
  box-sizing: border-box;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  padding: 0 10px;
  font: inherit;
  color: var(--text);
  white-space: nowrap;
  text-align: left;
  background: transparent;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.menu-item:hover,
.menu-item:focus-visible {
  background: var(--hover);
}

.menu-item:focus-visible {
  outline-offset: -2px;
}

.menu-item .ui-icon {
  width: 14px;
  height: 14px;
  color: var(--red);
}
</style>
