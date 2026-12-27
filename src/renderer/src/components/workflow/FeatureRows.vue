<script setup lang="ts">
import { usePrEntry } from '../../composables/use-pr-entry'
/**
 * Eine Liste von Feature-Zeilen mit ⋯-Knopf und Menü: Rechtsklick, der ⋯-Knopf
 * (oder Kontextmenü-Taste, Umschalt+F10) auf einer Zeile: Board öffnen, eine
 * Session im Feature starten, das Feature bearbeiten. Wie im Session-Baum in
 * der Oberfläche (`ContextMenu`), mit Pfeiltasten; Esc gibt den Fokus zurück.
 * Die Übersicht, ihre Abschnitte, die Suche und die Seite eines Epics nutzen sie.
 * Neben dem ⋯-Knopf der Schalter „Autopilot“ des Features (workflow-board/62, Q116); Fastlane schaltet das Menü (workflows/87).
 */
import { computed, ref, useTemplateRef, type ComponentPublicInstance } from 'vue'
import type { Feature } from '../../../../shared/workflow/model'
import type { PriorityList } from '../../../../shared/workflow/priority-moves'
import { menuEntries, featureMenuCommands, type FeatureMenuState } from '../../../../shared/commands'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { toMenuItems, type MenuItem } from '../../menus/menu-items'
import { useOverlaysStore } from '../../stores/overlays'
import { useStartupStore } from '../../stores/startup'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNoticesStore } from '../../stores/workflow-notices'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import { useWorkflowBoardStore } from '../../stores/workflow-board'
import AppIcon from '../ui/AppIcon.vue'
import SwitchButton from '../ui/SwitchButton.vue'
import './row-more.css'
import ContextMenu from '../ui/ContextMenu.vue'
import { NO_STATS, type FeatureStats } from '../../workflow/feature-list'
import FeatureRow from './FeatureRow.vue'
import { focusMenuOpener } from '../../composables/use-menu-focus'
import { useRowDeparture } from '../../composables/use-row-departure'
import { useListOrder } from '../../composables/use-list-order'
import { useAutopilotSwitch, useFastlaneSwitch } from '../../composables/use-mark-switch'

const props = defineProps<{
  features: readonly Feature[]
  stats: ReadonlyMap<string, FeatureStats>
  /** Das Epic je Feature für die Zeile „in <Epic>“ (flache Suche). */
  epicOf?: ((feature: Feature) => string | undefined) | undefined
  /** `id` der Liste (Ziel von `aria-controls` der Suche) und die Überschrift, die sie benennt. */
  listId?: string | undefined
  labelledby?: string | undefined
  /** Die Liste der Priorität, die Ziehen und „Nach oben“/„Nach unten“ schreiben (workflow-board/61); ohne: nicht ordnen. */
  order?: PriorityList | undefined
}>()

const board = useWorkflowStateStore()
const boardNotices = useWorkflowNoticesStore()
const navigation = useWorkflowNavigationStore()
const workflowDialogs = useWorkflowDialogsStore()
const workflow = useWorkflowBoardStore()
const startup = useStartupStore()
const overlays = useOverlaysStore()
const prEntry = usePrEntry()
const t = useMessages()
const autopilot = useAutopilotSwitch()
const fastlane = useFastlaneSwitch()

const statsOf = (id: string): FeatureStats => props.stats.get(id) ?? NO_STATS

const menu = ref<{ id: number; feature: Feature; x: number; y: number }>()
let menuCount = 0
let menuOpener: HTMLElement | undefined
const list = useTemplateRef<ComponentPublicInstance>('list')
const rowOf = (id: string) =>
  (list.value?.$el as HTMLElement | undefined)?.querySelector<HTMLElement>(`[data-feature="${CSS.escape(id)}"]`)

const departure = useRowDeparture({
  rows: () => props.features,
  dialogOpen: () => overlays.has('dialog'),
  row: rowOf,
  heading: () => (props.labelledby ? document.getElementById(props.labelledby) : null)
})

const byId = computed(() => new Map(props.features.map((feature) => [feature.id, feature])))
const order = useListOrder({
  ids: () => props.features.map(({ id }) => id),
  list: () => props.order,
  titleOf: (id) => byId.value.get(id)?.title ?? id,
  focus: (id) => rowOf(id)?.focus()
})
/** Die Zeilen in der Folge, die gerade gilt: beim Ziehen und bis das Schreiben fertig ist die neue. */
const shown = computed(() => order.order.value.flatMap((id) => byId.value.get(id) ?? []))

const menuItems = computed<MenuItem[]>(() => {
  const feature = menu.value?.feature
  if (!feature) return []
  const words = t.value.workflow.features.menu
  // Im geöffneten Epic gehört „Aus Epic entfernen“ dazu (workflow-board/50).
  const inOpenEpic = board.view === 'features' && !!board.epicId && feature.epic === board.epicId
  const state: FeatureMenuState = {
    configured: !!board.config,
    startBlocked: feature.sunset ? words.sunset : startup.sessionBlockText,
    inOpenEpic,
    fastlane: feature.sunset ? undefined : fastlane.isOn(feature),
    place: order.place(feature.id)
  }
  const entries = toMenuItems(menuEntries(featureMenuCommands, t.value, state, api.host.id), {
    'feature-open': () => navigation.showBoard(feature.id),
    'feature-start-session': () => void workflow.startBoardSession(feature.id),
    'feature-edit': () => workflowDialogs.editFeature(feature.id),
    'feature-set-fastlane': () => void fastlane.switchFeature(feature, true),
    'feature-remove-fastlane': () => void fastlane.switchFeature(feature, false),
    'feature-epic': () => {
      if (inOpenEpic) departure.plan(feature.id)
      workflowDialogs.openEpic({ kind: 'pick', feature: feature.id })
    },
    'feature-remove-from-epic': () => void removeFromEpic(feature),
    'feature-move-up': () => void order.shift(feature.id, -1),
    'feature-move-down': () => void order.shift(feature.id, 1)
  })
  return prEntry.withEntry(entries, () => ({
    title: feature.title,
    prompt: feature.title + '\n' + feature.description,
    links: [{ kind: 'feature', ref: feature.path }],
    tickets: board.tickets.filter((ticket) => ticket.feature === feature.id).map((ticket) => ticket.path)
  }))
})

/** „Aus Epic entfernen“: nur die Zeile `epic:` der `spec.md` verschwindet. */
async function removeFromEpic(feature: Feature): Promise<void> {
  const text = t.value.workflow.epic
  departure.plan(feature.id)
  const result = await board.epicWork.assign([feature.id], '')
  boardNotices.notifyPage(
    !result.ok ? result.message : result.failed.length ? text.notSaved(result.failed) : text.pick.removed(feature.title)
  )
}

function showMenu(feature: Feature, x: number, y: number, opener: EventTarget | null): void {
  // Der Fokus kehrt zur Zeile zurück oder zum ⋯-Knopf, je nachdem, woher das Menü kam.
  menuOpener =
    opener instanceof HTMLElement ? (opener.closest<HTMLElement>('.feature-row, .row-more') ?? undefined) : undefined
  menu.value = { id: ++menuCount, feature, x, y }
}

function menuFromKeyboard(event: KeyboardEvent, feature: Feature): void {
  if (order.keydown(event, feature.id)) return
  if (event.key !== 'ContextMenu' && !(event.key === 'F10' && event.shiftKey)) return
  event.preventDefault()
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  showMenu(feature, box.left + 24, box.bottom, event.currentTarget)
}

function menuFromButton(event: MouseEvent, feature: Feature): void {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  showMenu(feature, box.left, box.bottom + 4, event.currentTarget)
}

function closeMenu(restoreFocus: boolean): void {
  menu.value = undefined
  if (restoreFocus) focusMenuOpener(() => menuOpener)
}
</script>

<template>
  <TransitionGroup
    :id="listId"
    ref="list"
    tag="ul"
    class="feature-list"
    :aria-labelledby="labelledby"
    @dragover="order.allow"
    @drop="order.drop"
  >
    <li
      v-for="feature in shown"
      :key="feature.id"
      :data-lifted="order.dragging.value === feature.id || undefined"
      @dragstart="order.start(feature.id, $event)"
      @dragover="order.over(feature.id, $event)"
      @dragend="order.end"
    >
      <FeatureRow
        :feature="feature"
        :stats="statsOf(feature.id)"
        :data-feature="feature.id"
        :epic="epicOf?.(feature)"
        :fastlane="!feature.sunset && fastlane.isOn(feature)"
        :draggable="order.enabled() ? 'true' : undefined"
        :class="{ 'menu-open': menu?.feature.id === feature.id }"
        @click="navigation.showBoard(feature.id)"
        @contextmenu.prevent="showMenu(feature, $event.clientX, $event.clientY, $event.currentTarget)"
        @keydown="menuFromKeyboard($event, feature)"
      />
      <SwitchButton
        class="row-switch"
        :on="autopilot.isOn(feature)"
        :label="t.autopilot.name"
        :name="feature.title"
        :disabled="feature.sunset"
        @toggle="autopilot.switchFeature(feature, $event)"
      />
      <button
        type="button"
        class="row-more"
        :class="{ open: menu?.feature.id === feature.id }"
        :aria-label="t.workflow.features.menu.label(feature.title)"
        :title="t.workflow.features.menu.label(feature.title)"
        aria-haspopup="menu"
        :aria-expanded="menu?.feature.id === feature.id"
        @click="menuFromButton($event, feature)"
      >
        <AppIcon name="more" />
      </button>
    </li>
  </TransitionGroup>
  <p v-if="order.enabled()" class="visually-hidden" role="status">{{ order.announce.value }}</p>
  <ContextMenu
    v-if="menu"
    :key="menu.id"
    :items="menuItems"
    :x="menu.x"
    :y="menu.y"
    :label="t.workflow.features.menu.label(menu.feature.title)"
    @close="closeMenu"
  />
</template>

<style scoped src="./reorder.css"></style>

<style scoped>
/* Die Liste: Zeilen als leise Karten, Abstand statt Trennlinien. */
.feature-list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* Der ⋯-Knopf liegt neben der Zeile, nicht darin (kein Knopf im Knopf); die Zeile hält ihm rechts Platz frei. */
.feature-list li {
  position: relative;
}

.row-more,
.row-switch {
  top: 50%;
  transform: translateY(-50%);
}

/* Auf dem ⋯-Knopf gehört die Zeile dazu, wie beim Zeigen auf die Zeile selbst. */
.feature-list li:has(.row-more:hover) :deep(.feature-row:not(.needs-you)) {
  background: var(--hover);
  border-color: var(--line-hover);
}

@container workflow (max-width: 720px) {
  .row-more,
  .row-switch {
    top: 8px;
    transform: none;
  }
}
</style>
