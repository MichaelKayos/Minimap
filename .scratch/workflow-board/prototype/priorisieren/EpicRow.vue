<script setup lang="ts">
/**
 * Entwurf (workflow-board/61, 62): die echte `EpicRow.vue` mit „Nach oben“, „Nach unten“ (Q104) und dem Schalter
 * „Autopilot“ für alle seine Features neben der Karte (Q116) und ziehbarer Karte. Sonst unverändert; beim Bau ersetzt sie das Original.
 *
 * Eine Epic-Karte der Übersicht mit ⋯-Knopf und Menü (workflow-board/50, Entscheidung 18):
 * Öffnen, Neue Session in diesem Epic (workflow-board/57), Neues Feature darin, Features zuordnen, Epic bearbeiten, Epic löschen;
 * für ein nicht eingetragenes Epic Öffnen, Neue Session und Eintragen. Wie am Feature: Rechtsklick,
 * der ⋯-Knopf neben der Karte oder die Kontextmenü-Taste (Umschalt+F10), mit
 * Pfeiltasten; Esc gibt den Fokus zurück. Ein Klick auf die Karte öffnet das Epic.
 */
import { computed, ref } from 'vue'
import type { EpicCard as Card } from '@src/shared/workflow/backlog'
import { menuEntries, epicMenuCommands, type EpicMenuState } from '@src/shared/commands'
import { api } from '@src/renderer/src/app/api'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { toMenuItems, type MenuItem } from '@src/renderer/src/menus/menu-items'
import { useStartupStore } from '@src/renderer/src/stores/startup'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import '@src/renderer/src/components/workflow/row-more.css'
import ContextMenu from '@src/renderer/src/components/ui/ContextMenu.vue'
import EpicCard from '@src/renderer/src/components/workflow/EpicCard.vue'
import { focusMenuOpener } from '@src/renderer/src/composables/use-menu-focus'
import { currentLanguage } from '@src/renderer/src/composables/use-i18n'
import { textsFor } from './texte'
import AutopilotSwitch from './AutopilotSwitch.vue'

const props = defineProps<{
  card: Card
  compact?: boolean | undefined
  /** Wo die Karte steht, für „Nach oben“ und „Nach unten“. */
  first?: boolean | undefined
  last?: boolean | undefined
  /** Wie viele seiner Features den Autopilot an haben. */
  autopilotCount?: number | undefined
  draggable?: boolean | undefined
}>()
const emit = defineEmits<{ shift: [delta: -1 | 1]; autopilot: [on: boolean] }>()
const words = textsFor(currentLanguage())
/** An, wenn alle Features des Epics ihn an haben; bei einigen steht „n/m“ daneben und ein Klick schaltet alle an. */
const allOn = computed(() => props.card.featureCount > 0 && props.autopilotCount === props.card.featureCount)
const partly = computed(() =>
  !allOn.value && (props.autopilotCount ?? 0) > 0 ? `${props.autopilotCount}/${props.card.featureCount}` : undefined
)

const board = useWorkflowStateStore()
const navigation = useWorkflowNavigationStore()
const workflowDialogs = useWorkflowDialogsStore()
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
    'epic-delete': () => workflowDialogs.openEpic({ kind: 'delete', id }),
    // Ohne `place` im Zustand unsichtbar; der Entwurf hängt seine Einträge unten an.
    'epic-move-up': () => emit('shift', -1),
    'epic-move-down': () => emit('shift', 1)
  }).concat([
    { id: 'epic-move-up', label: words.up, key: 'Alt+↑', disabled: !!props.first, separated: true, run: () => emit('shift', -1) },
    { id: 'epic-move-down', label: words.down, key: 'Alt+↓', disabled: !!props.last, run: () => emit('shift', 1) }
  ])
})

function show(x: number, y: number, opener: EventTarget | null): void {
  // Der Fokus kehrt zur Karte zurück oder zum ⋯-Knopf, je nachdem, woher das Menü kam.
  menuOpener =
    opener instanceof HTMLElement ? (opener.closest<HTMLElement>('.epic-card, .row-more') ?? undefined) : undefined
  menu.value = { id: ++menuCount, x, y }
}

function fromKeyboard(event: KeyboardEvent): void {
  if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
    event.preventDefault()
    emit('shift', event.key === 'ArrowUp' ? -1 : 1)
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
      :draggable="draggable"
      :data-epic="card.id"
      @click="navigation.showEpic(card.id)"
      @contextmenu.prevent="show($event.clientX, $event.clientY, $event.currentTarget)"
      @keydown="fromKeyboard"
    />
    <AutopilotSwitch
      class="row-switch"
      :on="allOn"
      :label="words.autopilot"
      :name="card.title"
      :detail="partly"
      :disabled="!card.featureCount"
      @toggle="emit('autopilot', $event)"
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

/* Platz rechts für Schalter (mit „n/m“) und ⋯-Knopf. */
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
