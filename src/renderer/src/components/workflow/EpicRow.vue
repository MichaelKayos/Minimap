<script setup lang="ts">
/**
 * Eine Epic-Karte der Übersicht mit ⋯-Knopf und Menü (workflow-board/50, Entscheidung 18):
 * Öffnen, Neue Session in diesem Epic (workflow-board/57), Neues Feature darin, Features zuordnen, Epic bearbeiten, Epic löschen;
 * für ein nicht eingetragenes Epic Öffnen, Neue Session und Eintragen. Wie am Feature: Rechtsklick,
 * der ⋯-Knopf neben der Karte oder die Kontextmenü-Taste (Umschalt+F10), mit
 * Pfeiltasten; Esc gibt den Fokus zurück. Ein Klick auf die Karte öffnet das Epic.
 */
import { computed, nextTick, ref } from 'vue'
import type { EpicCard as Card } from '../../../../shared/workflow/backlog'
import { menuEntries, epicMenuCommands, type EpicMenuState } from '../../../../shared/commands'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { toMenuItems, type MenuItem } from '../../menus/menu-items'
import { useOverlaysStore } from '../../stores/overlays'
import { useStartupStore } from '../../stores/startup'
import { useWorkflowBoardStore } from '../../stores/workflow-board'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import AppIcon from '../ui/AppIcon.vue'
import ContextMenu from '../ui/ContextMenu.vue'
import EpicCard from './EpicCard.vue'

const props = defineProps<{ card: Card; compact?: boolean | undefined }>()

const board = useWorkflowStateStore()
const navigation = useWorkflowNavigationStore()
const workflowDialogs = useWorkflowDialogsStore()
const overlays = useOverlaysStore()
const startup = useStartupStore()
const workflow = useWorkflowBoardStore()
const t = useMessages()

const menu = ref<{ id: number; x: number; y: number }>()
let menuCount = 0
let menuOpener: HTMLElement | undefined

const label = computed(() => t.value.workflow.features.epics.menu.label(props.card.title))
const items = computed<MenuItem[]>(() => {
  const id = props.card.id
  const state: EpicMenuState = {
    configured: !!board.config,
    listed: props.card.listed,
    startBlocked: startup.sessionBlockText
  }
  return toMenuItems(menuEntries(epicMenuCommands, t.value, state, api.host.id), {
    'epic-open': () => navigation.showEpic(id),
    'epic-start-session': () => void workflow.startEpicSession(id),
    'epic-register': () => workflowDialogs.openEpic({ kind: 'register', id }),
    'epic-new-feature': () => workflowDialogs.openNewFeature(id),
    'epic-assign': () => workflowDialogs.openEpic({ kind: 'assign', id }),
    'epic-edit': () => workflowDialogs.openEpic({ kind: 'edit', id }),
    'epic-delete': () => workflowDialogs.openEpic({ kind: 'delete', id })
  })
})

function show(x: number, y: number, opener: EventTarget | null): void {
  // Der Fokus kehrt zur Karte zurück oder zum ⋯-Knopf, je nachdem, woher das Menü kam.
  menuOpener =
    opener instanceof HTMLElement ? (opener.closest<HTMLElement>('.epic-card, .row-more') ?? undefined) : undefined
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
  if (restoreFocus)
    void nextTick(() => {
      if (menuOpener?.isConnected && !overlays.has('dialog')) menuOpener.focus()
    })
}
</script>

<template>
  <div class="epic-row">
    <EpicCard
      :card="card"
      :compact="compact"
      :class="{ 'menu-open': !!menu }"
      @click="navigation.showEpic(card.id)"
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
