<script setup lang="ts">
/**
 * Eine Liste von Feature-Zeilen mit ⋯-Knopf und Menü: Rechtsklick, der ⋯-Knopf
 * (oder Kontextmenü-Taste, Umschalt+F10) auf einer Zeile: Board öffnen, eine
 * Session im Feature starten, das Feature bearbeiten. Wie im Session-Baum in
 * der Oberfläche (`ContextMenu`), mit Pfeiltasten; Esc gibt den Fokus zurück.
 * Die Übersicht, ihre Abschnitte, die Suche und die Seite eines Epics nutzen sie.
 */
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import type { Feature } from '../../../../shared/workflow/model'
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
import ContextMenu from '../ui/ContextMenu.vue'
import { NO_STATS, type FeatureStats } from '../../workflow/feature-list'
import FeatureRow from './FeatureRow.vue'

const props = defineProps<{
  features: readonly Feature[]
  stats: ReadonlyMap<string, FeatureStats>
  /** Das Epic je Feature für die Zeile „in <Epic>“ (flache Suche). */
  epicOf?: ((feature: Feature) => string | undefined) | undefined
  /** `id` der Liste (Ziel von `aria-controls` der Suche) und die Überschrift, die sie benennt. */
  listId?: string | undefined
  labelledby?: string | undefined
}>()

const board = useWorkflowStateStore()
const boardNotices = useWorkflowNoticesStore()
const navigation = useWorkflowNavigationStore()
const workflowDialogs = useWorkflowDialogsStore()
const workflow = useWorkflowBoardStore()
const startup = useStartupStore()
const overlays = useOverlaysStore()
const t = useMessages()

const statsOf = (id: string): FeatureStats => props.stats.get(id) ?? NO_STATS

const menu = ref<{ id: number; feature: Feature; x: number; y: number }>()
let menuCount = 0
let menuOpener: HTMLElement | undefined
const list = useTemplateRef<HTMLElement>('list')

/**
 * Wohin der Fokus geht, wenn die Zeile aus der Liste verschwindet (aus dem Epic
 * entfernt oder in ein anderes gelegt): die nächste Zeile, sonst die
 * vorherige, sonst die Überschrift der Liste. Sonst fiele er auf `body`.
 */
let departing: { id: string; neighbours: string[] } | undefined

function planFocus(feature: Feature): void {
  const at = props.features.findIndex(({ id }) => id === feature.id)
  departing = {
    id: feature.id,
    neighbours: [props.features[at + 1]?.id, props.features[at - 1]?.id].flatMap((id) => id ?? [])
  }
}

function focusAfterDeparture(): void {
  const plan = departing
  if (!plan) return
  // Ein Dialog hat den Fokus noch: wenn er zu ist, noch einmal (der Stapel der Overlays, nicht das DOM).
  if (overlays.has('dialog')) return void (afterDialog = true)
  const active = document.activeElement
  departing = undefined
  // Der Fokus ist schon an einer sinnvollen Stelle: nicht wegnehmen.
  if (active && active !== document.body && active.isConnected) return
  const row = plan.neighbours
    .map((id) => list.value?.querySelector<HTMLElement>(`[data-feature="${CSS.escape(id)}"]`))
    .find((one) => !!one)
  const heading = props.labelledby ? document.getElementById(props.labelledby) : null
  if (!row && heading && !heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1')
  ;(row ?? heading)?.focus()
}

/** Das Feature ging, während ein Dialog offen war: Der Fokus folgt, sobald er zu ist. */
let afterDialog = false
watch(
  () => overlays.has('dialog'),
  (open) => {
    if (open || !afterDialog) return
    afterDialog = false
    void nextTick(focusAfterDeparture)
  }
)

watch(
  () => props.features,
  (now) => {
    if (departing && !now.some(({ id }) => id === departing?.id)) void nextTick(focusAfterDeparture)
  }
)
// Die letzte Zeile ging: Die Liste verschwindet mit ihrem Aufrufer.
onBeforeUnmount(() => {
  if (departing) void nextTick(focusAfterDeparture)
})

const menuItems = computed<MenuItem[]>(() => {
  const feature = menu.value?.feature
  if (!feature) return []
  const words = t.value.workflow.features.menu
  // Im geöffneten Epic gehört „Aus Epic entfernen“ dazu (workflow-board/50).
  const inOpenEpic = board.view === 'features' && !!board.epicId && feature.epic === board.epicId
  const state: FeatureMenuState = {
    configured: !!board.config,
    startBlocked: feature.sunset ? words.sunset : startup.sessionBlockText,
    inOpenEpic
  }
  return toMenuItems(menuEntries(featureMenuCommands, t.value, state, api.host.id), {
    'feature-open': () => navigation.showBoard(feature.id),
    'feature-start-session': () => void workflow.startBoardSession(feature.id),
    'feature-edit': () => workflowDialogs.editFeature(feature.id),
    'feature-epic': () => {
      if (inOpenEpic) planFocus(feature)
      workflowDialogs.openEpic({ kind: 'pick', feature: feature.id })
    },
    'feature-remove-from-epic': () => void removeFromEpic(feature)
  })
})

/** „Aus Epic entfernen“: nur die Zeile `epic:` der `spec.md` verschwindet. */
async function removeFromEpic(feature: Feature): Promise<void> {
  const text = t.value.workflow.epic
  planFocus(feature)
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
  // Hat die Wahl einen Dialog geöffnet oder die Ansicht gewechselt, bleibt der Fokus dort.
  if (restoreFocus)
    void nextTick(() => {
      if (menuOpener?.isConnected && !overlays.has('dialog')) menuOpener.focus()
    })
}
</script>

<template>
  <ul :id="listId" ref="list" class="feature-list" :aria-labelledby="labelledby">
    <li v-for="feature in features" :key="feature.id">
      <FeatureRow
        :feature="feature"
        :stats="statsOf(feature.id)"
        :data-feature="feature.id"
        :epic="epicOf?.(feature)"
        :class="{ 'menu-open': menu?.feature.id === feature.id }"
        @click="navigation.showBoard(feature.id)"
        @contextmenu.prevent="showMenu(feature, $event.clientX, $event.clientY, $event.currentTarget)"
        @keydown="menuFromKeyboard($event, feature)"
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
  </ul>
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

.row-more {
  position: absolute;
  top: 50%;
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
  transform: translateY(-50%);
}

.row-more:hover,
.row-more.open {
  color: var(--text);
  background: var(--selected);
}

/* Auf dem ⋯-Knopf gehört die Zeile dazu, wie beim Zeigen auf die Zeile selbst. */
.feature-list li:has(.row-more:hover) :deep(.feature-row:not(.needs-you)) {
  background: var(--hover);
  border-color: var(--line-hover);
}

@container workflow (max-width: 720px) {
  .row-more {
    top: 8px;
    transform: none;
  }
}
</style>
