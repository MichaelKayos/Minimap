<script setup lang="ts">
import { usePrEntry } from '../../composables/use-pr-entry'
/**
 * Eine Epic-Karte der Übersicht mit ⋯-Knopf und Menü (workflow-board/50, Entscheidung 18):
 * Öffnen, Neue Session in diesem Epic (workflow-board/57), Neues Feature darin, Features zuordnen, Epic bearbeiten, Epic löschen;
 * für ein nicht eingetragenes Epic Öffnen, Neue Session und Eintragen. Wie am Feature: Rechtsklick,
 * der ⋯-Knopf neben der Karte oder die Kontextmenü-Taste (Umschalt+F10), mit
 * Pfeiltasten; Esc gibt den Fokus zurück. Ein Klick auf die Karte öffnet das Epic.
 * In der Liste der eingetragenen Epics dazu „Nach oben“, „Nach unten“ und Alt+↑/↓ (workflow-board/61).
 * Neben dem ⋯-Knopf der Schalter „Autopilot“ für alle seine Features (workflow-board/62, Q116).
 */
import { computed, ref } from 'vue'
import type { EpicCard as Card } from '../../../../shared/workflow/backlog'
import {
  commandForKey,
  menuEntries,
  epicMenuCommands,
  type EpicMenuState,
  type ListPlace
} from '../../../../shared/commands'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { toMenuItems, type MenuItem } from '../../menus/menu-items'
import { useStartupStore } from '../../stores/startup'
import { useWorkflowBoardStore } from '../../stores/workflow-board'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import AppIcon from '../ui/AppIcon.vue'
import SwitchButton from '../ui/SwitchButton.vue'
import './row-more.css'
import ContextMenu from '../ui/ContextMenu.vue'
import EpicCard from './EpicCard.vue'
import { focusMenuOpener } from '../../composables/use-menu-focus'
import { useAutopilotSwitch } from '../../composables/use-autopilot-switch'

const props = defineProps<{
  card: Card
  compact?: boolean | undefined
  /** Wo die Karte in der Liste steht, die sich ordnen lässt; ohne lässt sie sich nicht bewegen. */
  place?: ListPlace | undefined
}>()
/** Eine Stelle nach oben (`-1`) oder unten (`1`): Menü oder Alt+↑/↓; ordnen tut die Liste. */
const emit = defineEmits<{ shift: [delta: -1 | 1] }>()

const board = useWorkflowStateStore()
const navigation = useWorkflowNavigationStore()
const workflowDialogs = useWorkflowDialogsStore()
const startup = useStartupStore()
const workflow = useWorkflowBoardStore()
const prEntry = usePrEntry()
const t = useMessages()
const autopilot = useAutopilotSwitch()
const autopilotState = computed(() => autopilot.epicState(props.card.id))

const menu = ref<{ id: number; x: number; y: number }>()
let menuCount = 0
let menuOpener: HTMLElement | undefined

const label = computed(() => t.value.workflow.features.epics.menu.label(props.card.title))
const items = computed<MenuItem[]>(() => {
  const id = props.card.id
  const state: EpicMenuState = {
    configured: !!board.config,
    listed: props.card.listed,
    startBlocked: startup.sessionBlockText,
    place: props.place
  }
  const entries = toMenuItems(menuEntries(epicMenuCommands, t.value, state, api.host.id), {
    'epic-open': () => navigation.showEpic(id),
    'epic-start-session': () => void workflow.startEpicSession(id),
    'epic-register': () => workflowDialogs.openEpic({ kind: 'register', id }),
    'epic-new-feature': () => workflowDialogs.openNewFeature(id),
    'epic-assign': () => workflowDialogs.openEpic({ kind: 'assign', id }),
    'epic-edit': () => workflowDialogs.openEpic({ kind: 'edit', id }),
    'epic-delete': () => workflowDialogs.openEpic({ kind: 'delete', id }),
    'epic-move-up': () => emit('shift', -1),
    'epic-move-down': () => emit('shift', 1)
  })
  return prEntry.withEntry(entries, () => {
    const features = board.features.filter((f) => f.epic === id)
    return {
      title: props.card.title,
      prompt: props.card.title + '\n' + features.map((f) => f.title).join('\n'),
      links: features.map((f) => ({ kind: 'feature' as const, ref: f.path })),
      tickets: board.tickets.filter((t) => features.some((f) => f.id === t.feature)).map((t) => t.path)
    }
  })
})

function show(x: number, y: number, opener: EventTarget | null): void {
  // Der Fokus kehrt zur Karte zurück oder zum ⋯-Knopf, je nachdem, woher das Menü kam.
  menuOpener =
    opener instanceof HTMLElement ? (opener.closest<HTMLElement>('.epic-card, .row-more') ?? undefined) : undefined
  menu.value = { id: ++menuCount, x, y }
}

function fromKeyboard(event: KeyboardEvent): void {
  const move = props.place && commandForKey(event, epicMenuCommands, ['epic-move-up', 'epic-move-down'], api.host.id)
  if (move) {
    event.preventDefault()
    emit('shift', move === 'epic-move-up' ? -1 : 1)
    return
  }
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
  if (restoreFocus) focusMenuOpener(() => menuOpener)
}
</script>

<template>
  <div class="epic-row">
    <EpicCard
      :card="card"
      :compact="compact"
      :class="{ 'menu-open': !!menu }"
      :draggable="place ? 'true' : undefined"
      :data-epic="card.id"
      @click="navigation.showEpic(card.id)"
      @contextmenu.prevent="show($event.clientX, $event.clientY, $event.currentTarget)"
      @keydown="fromKeyboard"
    />
    <SwitchButton
      class="row-switch"
      :on="autopilotState.on"
      :label="t.autopilot.name"
      :name="card.title"
      :detail="autopilotState.detail"
      :disabled="autopilotState.disabled"
      @toggle="autopilot.switchEpic(card.id, $event)"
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

.row-more,
.row-switch {
  top: 12px;
}

/* Platz rechts für den Schalter (mit „n/m“) und den ⋯-Knopf, damit sie weder Pfeil noch Zähler verdecken. */
.epic-row :deep(.epic-card) {
  padding-right: 172px;
}

@container workflow (max-width: 720px) {
  .epic-row :deep(.epic-card) {
    padding-right: 168px;
  }
}

/* Auf dem ⋯-Knopf gehört die Karte dazu, wie beim Zeigen auf die Karte selbst. */
.epic-row:has(.row-more:hover) :deep(.epic-card:not(.needs-you)),
.epic-row :deep(.epic-card.menu-open) {
  background: var(--hover);
  border-color: var(--line-hover);
}
</style>
