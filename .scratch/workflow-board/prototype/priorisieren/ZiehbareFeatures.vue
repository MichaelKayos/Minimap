<script setup lang="ts">
/**
 * Entwurf (workflow-board/61, 62): die Liste der Feature-Zeilen wie `FeatureRows.vue`, dazu ordnen per Ziehen, mit
 * Alt+↑/↓ an der fokussierten Zeile und mit „Nach oben“/„Nach unten“ im Kontextmenü (Q104), und „Autopilot“
 * als Schalter neben jeder Zeile (Q116). Eine Bewegung meldet die ganze neue Reihenfolge dieser einen Liste (`move`); geschrieben wird beim Aufrufer.
 */
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import type { Feature } from '@src/shared/workflow/model'
import { featureMenuCommands, menuEntries, type FeatureMenuState } from '@src/shared/commands'
import { api } from '@src/renderer/src/app/api'
import { currentLanguage, useMessages } from '@src/renderer/src/composables/use-i18n'
import { focusMenuOpener } from '@src/renderer/src/composables/use-menu-focus'
import { toMenuItems, type MenuItem } from '@src/renderer/src/menus/menu-items'
import { useStartupStore } from '@src/renderer/src/stores/startup'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { NO_STATS, type FeatureStats } from '@src/renderer/src/workflow/feature-list'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import ContextMenu from '@src/renderer/src/components/ui/ContextMenu.vue'
import '@src/renderer/src/components/workflow/row-more.css'
import AutopilotSwitch from './AutopilotSwitch.vue'
import FeatureRow from './FeatureRow.vue'
import { shifted } from './reihenfolge'
import { textsFor } from './texte'
import { useReorder } from './use-ziehen'

const props = defineProps<{
  features: readonly Feature[]
  stats: ReadonlyMap<string, FeatureStats>
  autopilot: ReadonlySet<string>
  /** Aus bei aktiver Suche (Q104). */
  draggable: boolean
  listId?: string | undefined
}>()
const emit = defineEmits<{ move: [next: string[], id: string]; autopilot: [id: string, on: boolean] }>()

const board = useWorkflowStateStore()
const navigation = useWorkflowNavigationStore()
const workflowDialogs = useWorkflowDialogsStore()
const workflow = useWorkflowBoardStore()
const startup = useStartupStore()
const t = useMessages()
const words = textsFor(currentLanguage())
const list = useTemplateRef<HTMLElement>('list')
const announce = ref('')

const ids = (): string[] => props.features.map(({ id }) => id)
const reorder = useReorder({ ids, enabled: () => props.draggable, commit: (next, id) => commit(next, id) })
const byId = computed(() => new Map(props.features.map((feature) => [feature.id, feature])))
const shown = computed(() => reorder.order.value.flatMap((id) => byId.value.get(id) ?? []))
const statsOf = (id: string): FeatureStats => props.stats.get(id) ?? NO_STATS

function commit(next: string[], id: string): void {
  emit('move', next, id)
  const title = byId.value.get(id)?.title ?? id
  announce.value = words.position(title, next.indexOf(id) + 1, next.length)
}

/** Eine Stelle hoch oder runter; der Fokus bleibt auf der bewegten Zeile. */
async function shift(id: string, delta: -1 | 1): Promise<void> {
  const next = shifted(ids(), id, delta)
  if (next.join() === ids().join()) return
  commit(next, id)
  await nextTick()
  list.value?.querySelector<HTMLElement>(`[data-feature="${CSS.escape(id)}"]`)?.focus()
}

const menu = ref<{ id: number; feature: Feature; x: number; y: number }>()
let menuCount = 0
let menuOpener: HTMLElement | undefined

const menuItems = computed<MenuItem[]>(() => {
  const feature = menu.value?.feature
  if (!feature) return []
  const state: FeatureMenuState = {
    configured: !!board.config,
    startBlocked: feature.sunset ? t.value.workflow.features.menu.sunset : startup.sessionBlockText,
    inOpenEpic: false
  }
  const at = ids().indexOf(feature.id)
  return toMenuItems(menuEntries(featureMenuCommands, t.value, state, api.host.id), {
    'feature-open': () => navigation.showBoard(feature.id),
    'feature-start-session': () => void workflow.startBoardSession(feature.id),
    'feature-edit': () => workflowDialogs.editFeature(feature.id),
    'feature-set-fastlane': () => {},
    'feature-remove-fastlane': () => {},
    'feature-epic': () => workflowDialogs.openEpic({ kind: 'pick', feature: feature.id }),
    'feature-remove-from-epic': () => {},
    // Ohne `place` im Zustand unsichtbar; der Entwurf hängt seine Einträge unten an.
    'feature-move-up': () => void shift(feature.id, -1),
    'feature-move-down': () => void shift(feature.id, 1)
  }).concat([
    {
      id: 'feature-move-up',
      label: words.up,
      key: 'Alt+↑',
      disabled: !props.draggable || at === 0,
      separated: true,
      run: () => void shift(feature.id, -1)
    },
    {
      id: 'feature-move-down',
      label: words.down,
      key: 'Alt+↓',
      disabled: !props.draggable || at === props.features.length - 1,
      run: () => void shift(feature.id, 1)
    }
  ])
})

function showMenu(feature: Feature, x: number, y: number, opener: EventTarget | null): void {
  menuOpener =
    opener instanceof HTMLElement ? (opener.closest<HTMLElement>('.feature-row, .row-more') ?? undefined) : undefined
  menu.value = { id: ++menuCount, feature, x, y }
}

function keydown(event: KeyboardEvent, feature: Feature): void {
  if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown') && props.draggable) {
    event.preventDefault()
    void shift(feature.id, event.key === 'ArrowUp' ? -1 : 1)
    return
  }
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

defineExpose({ freeze: reorder.freeze, reset: reorder.reset, openMenu: (id: string) => {
  const row = list.value?.querySelector<HTMLElement>(`[data-feature="${CSS.escape(id)}"]`)
  const feature = byId.value.get(id)
  if (!row || !feature) return
  const box = row.getBoundingClientRect()
  showMenu(feature, box.right - 220, box.top + 32, row)
} })
</script>

<template>
  <div ref="list">
  <TransitionGroup
    :id="listId"
    tag="ul"
    name="reorder"
    class="feature-list"
    @dragover="reorder.allow"
    @drop="reorder.drop"
  >
    <li
      v-for="feature in shown"
      :key="feature.id"
      :class="{ lifted: reorder.dragging.value === feature.id }"
      @dragstart="reorder.start(feature.id, $event)"
      @dragover="reorder.over(feature.id, $event)"
      @dragend="reorder.end"
    >
      <FeatureRow
        :feature="feature"
        :stats="statsOf(feature.id)"
        :draggable="draggable"
        :data-feature="feature.id"
        :class="{ 'menu-open': menu?.feature.id === feature.id }"
        @click="navigation.showBoard(feature.id)"
        @contextmenu.prevent="showMenu(feature, $event.clientX, $event.clientY, $event.currentTarget)"
        @keydown="keydown($event, feature)"
      />
      <AutopilotSwitch
        class="row-switch"
        :on="autopilot.has(feature.id)"
        :label="words.autopilot"
        :name="feature.title"
        :disabled="feature.sunset"
        @toggle="emit('autopilot', feature.id, $event)"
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
  </div>
  <p class="visually-hidden" role="status">{{ announce }}</p>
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
.feature-list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.feature-list li {
  position: relative;
}

.row-more,
.row-switch {
  top: 50%;
  transform: translateY(-50%);
}

.feature-list li:has(.row-more:hover) :deep(.feature-row:not(.needs-you)) {
  background: var(--hover);
  border-color: var(--line-hover);
}

/* Die gezogene Karte bleibt als Lücke an der Stelle, an der sie landet. */
.lifted {
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-m);
}

.lifted > * {
  visibility: hidden;
}

.reorder-move {
  transition: transform 160ms ease;
}

@media (prefers-reduced-motion: reduce) {
  .reorder-move {
    transition: none;
  }
}

@container workflow (max-width: 720px) {
  .row-more,
  .row-switch {
    top: 8px;
    transform: none;
  }
}
</style>
