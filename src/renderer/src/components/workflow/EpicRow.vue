<script setup lang="ts">
/**
 * Eine Epic-Karte der Übersicht mit ⋯-Knopf und Menü (workflow-board/50, Entscheidung 18):
 * Öffnen, Neues Feature darin, Features zuordnen, Epic bearbeiten, Epic löschen;
 * für ein nicht eingetragenes Epic Öffnen und Eintragen. Wie am Feature: Rechtsklick,
 * der ⋯-Knopf neben der Karte oder die Kontextmenü-Taste (Umschalt+F10), mit
 * Pfeiltasten; Esc gibt den Fokus zurück. Ein Klick auf die Karte öffnet das Epic.
 */
import { computed, nextTick, ref } from 'vue'
import type { EpicCard as Card } from '../../../../shared/workflow/backlog'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import ContextMenu, { type MenuItem } from '../ContextMenu.vue'
import EpicCard from './EpicCard.vue'

const props = defineProps<{ card: Card; compact?: boolean | undefined }>()

const workflow = useWorkflowStore()
const t = useMessages()

const menu = ref<{ id: number; x: number; y: number }>()
let menuCount = 0
let menuOpener: HTMLElement | undefined

const label = computed(() => t.value.workflow.features.epics.menu.label(props.card.title))
const items = computed<MenuItem[]>(() => {
  const words = t.value.workflow.features.epics.menu
  const id = props.card.id
  const open = { label: words.open, run: () => workflow.showEpic(id) }
  if (!props.card.listed) {
    return [open, { label: words.register, run: () => (workflow.epicDialog = { kind: 'register', id }), disabled: !workflow.config, separated: true }]
  }
  return [
    open,
    { label: words.newFeature, run: () => workflow.openNewFeature(id), disabled: !workflow.config },
    { label: words.assign, run: () => (workflow.epicDialog = { kind: 'assign', id }), disabled: !workflow.config },
    { label: words.edit, run: () => (workflow.epicDialog = { kind: 'edit', id }), disabled: !workflow.config, separated: true },
    { label: words.delete, run: () => (workflow.epicDialog = { kind: 'delete', id }), disabled: !workflow.config, danger: true }
  ]
})

function show(x: number, y: number, opener: EventTarget | null): void {
  // Der Fokus kehrt zur Karte zurück oder zum ⋯-Knopf, je nachdem, woher das Menü kam.
  menuOpener = opener instanceof HTMLElement ? opener.closest<HTMLElement>('.epic-card, .row-more') ?? undefined : undefined
  menu.value = { id: ++menuCount, x, y }
}

function fromKeyboard(event: KeyboardEvent): void {
  if (event.key !== 'ContextMenu' && !(event.key === 'F10' && event.shiftKey)) return
  event.preventDefault()
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  show(box.left + 24, box.bottom, event.currentTarget)
}

function fromButton(event: MouseEvent): void {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  show(box.left, box.bottom + 4, event.currentTarget)
}

function close(restoreFocus: boolean): void {
  menu.value = undefined
  // Hat die Wahl einen Dialog geöffnet oder die Ansicht gewechselt, bleibt der Fokus dort.
  if (restoreFocus) void nextTick(() => {
    if (menuOpener?.isConnected && !document.querySelector('dialog[open]')) menuOpener.focus()
  })
}
</script>

<template>
  <div class="epic-row">
    <EpicCard
      :card="card"
      :compact="compact"
      :class="{ 'menu-open': !!menu }"
      @click="workflow.showEpic(card.id)"
      @contextmenu.prevent="show($event.clientX, $event.clientY, $event.currentTarget)"
      @keydown="fromKeyboard"
    />
    <button
      type="button"
      class="row-more"
      :class="{ open: !!menu }"
      :aria-label="label"
      :title="label"
      aria-haspopup="menu"
      :aria-expanded="!!menu"
      @click="fromButton"
    >
      <AppIcon name="more" />
    </button>
    <ContextMenu v-if="menu" :key="menu.id" :items="items" :x="menu.x" :y="menu.y" :label="label" @close="close" />
  </div>
</template>

<style scoped>
/* Der ⋯-Knopf liegt neben der Karte, nicht darin (kein Knopf im Knopf); die Karte hält ihm rechts Platz frei. */
.epic-row {
  position: relative;
}

.row-more {
  position: absolute;
  top: 12px;
  right: 10px;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  color: var(--muted);
  background: transparent;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.row-more:hover,
.row-more.open {
  color: var(--text);
  background: var(--selected);
}

/* Auf dem ⋯-Knopf gehört die Karte dazu, wie beim Zeigen auf die Karte selbst. */
.epic-row:has(.row-more:hover) :deep(.epic-card:not(.needs-you)),
.epic-row :deep(.epic-card.menu-open) {
  background: var(--hover);
  border-color: var(--line-hover);
}
</style>
