<script setup lang="ts">
/**
 * „Neues Ticket ▾“: ein geteilter Knopf. Links legt er ein Ticket an, der Pfeil
 * öffnet ein kleines Menü mit „Neuer Bug“. Mit `light` ist er der eine helle
 * Knopf der Ansicht; bei offenen Details gibt er das Licht ab (One Light).
 */
import { computed, nextTick, ref, useId, watch } from 'vue'
import {
  boardNewMenuCommands,
  commandKeys,
  execute,
  menuEntries,
  type BoardNewMenuCommandId,
  type Handlers
} from '../../../../shared/commands'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { usePopupMenu } from '../../composables/use-popup-menu'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ light: boolean; disabled: boolean }>()
const emit = defineEmits<{ ticket: []; bug: [] }>()
const t = useMessages()
const menuId = useId()
const newTicketKey = commandKeys(api.host.id, 'board-new-ticket')
/** Die Einträge hinter dem Pfeil, aus dem Register. */
const entries = computed(() => menuEntries(boardNewMenuCommands, t.value, undefined, api.host.id))

const root = ref<HTMLElement>()
const toggle = ref<HTMLButtonElement>()
const items = ref<HTMLButtonElement[]>([])
// Ein Eintrag: Buchstaben springen nicht.
const { open, hide, onToggleKey, onMenuKey } = usePopupMenu(root, toggle, {
  items: () => items.value,
  show: () => void show(true),
  letters: false
})

async function show(focusFirst: boolean): Promise<void> {
  open.value = true
  await nextTick()
  if (focusFirst) items.value[0]?.focus()
}

const runs: Handlers<BoardNewMenuCommandId, void> = {
  'board-new-bug': () => {
    hide(true)
    emit('bug')
  }
}

watch(
  () => props.disabled,
  (now) => now && hide(false)
)
</script>

<template>
  <div ref="root" class="new-split" :class="{ light }">
    <button
      type="button"
      class="button main"
      :class="{ primary: light }"
      :disabled="disabled"
      :title="t.workflow.board.shortcut(t.workflow.board.newTicket, newTicketKey)"
      :aria-keyshortcuts="newTicketKey"
      data-command="board-new-ticket"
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
      <button
        v-for="entry in entries"
        :key="entry.id"
        ref="items"
        type="button"
        role="menuitem"
        class="menu-item"
        :data-command="entry.id"
        @click="execute(runs, entry.id, undefined)"
      >
        <AppIcon name="bug" /> {{ entry.label }}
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

/* Der Rest des Eintrags steht für beide Menüs in styles/buttons.css (`.menu-item`). */
.menu-item {
  display: flex;
  padding: 0 10px;
  white-space: nowrap;
}

.menu-item .ui-icon {
  width: 14px;
  height: 14px;
  color: var(--red);
}
</style>
