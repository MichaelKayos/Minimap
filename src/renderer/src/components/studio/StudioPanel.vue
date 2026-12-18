<script setup lang="ts">
/**
 * Der Bereich „Studio“ der Seitenleiste (design-studio/08, Q7, Q8, Q17, wie im
 * Clickdummy): erst Ideation und Interviews, dann Prototypen, darunter
 * „Nicht eingerichtet“ mit den Clickdummies ohne Prototyp. Fehlerhafte Dateien
 * stehen mit ihrem Grund am Ende; sie halten die anderen nicht auf.
 * Ein Klick wählt (`studio.open`), ein Clickdummy wird dabei erst zum Prototyp.
 * Das Plus steht in der Kopfzeile des Bereichs (app-rahmen/66) und öffnet hier sein Menü.
 */
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import { menuEntries } from '../../../../shared/commands'
import { studioAddCommands, studioMenuCommands } from '../../../../shared/studio-menu-commands'
import { api } from '../../app/api'
import { useInterviewsStore } from '../../stores/interviews'
import { useMessages } from '../../composables/use-i18n'
import { focusMenuOpener } from '../../composables/use-menu-focus'
import { toMenuItems, type MenuItem } from '../../menus/menu-items'
import { useSessionsStore } from '../../stores/sessions'
import { useStudioIdeasStore } from '../../stores/studio-ideas'
import InterviewList from './InterviewList.vue'
import StudioOtherFiles from './StudioOtherFiles.vue'
import StudioIdeas from './StudioIdeas.vue'
import StudioResearch from './StudioResearch.vue'
import { useResearchPoolStore } from '../../stores/research-pool'
import { useStudioStore } from '../../stores/studio'
import { studioRow } from '../../studio/studio-rows'
import AppIcon from '../ui/AppIcon.vue'
import ContextMenu from '../ui/ContextMenu.vue'
import StudioPrototypeRow from './StudioPrototypeRow.vue'

const interviews = useInterviewsStore()
const t = useMessages()
const studio = useStudioStore()
const ideas = useStudioIdeasStore()
const pool = useResearchPoolStore()
const researchEntry = useTemplateRef('researchEntry')

function leaveResearch(): void {
  pool.close()
  void nextTick(() => researchEntry.value?.focus())
}
const sessions = useSessionsStore()
const list = useTemplateRef('list')

const rows = computed(() => studio.prototypes.map((entry) => studioRow(entry, sessions.sessions ?? [])))
const empty = computed(() => !rows.value.length && !studio.snapshot.unset.length)
const ideaLabel = computed(() => (ideas.pending ? t.value.studio.ideas.running : t.value.studio.ideas.heading))

const menu = ref<{ id: number; target: string | null; x: number; y: number }>()
let menuCount = 0
let menuOpener: HTMLElement | undefined

function showMenu(target: string | null, x: number, y: number, opener: HTMLElement): void {
  menuOpener = opener
  menu.value = { id: ++menuCount, target, x, y }
}

/** Das Menü des Plus in der Kopfzeile, unter dem Knopf. */
function showAddMenu(button: HTMLElement): void {
  const box = button.getBoundingClientRect()
  showMenu(null, box.left, box.bottom + 4, button)
}

/** Offen und Id des Menüs am Plus, für `aria-expanded` und `aria-controls` in der Kopfzeile. */
const addMenuId = useId()
const addMenu = computed(() => ({ open: menu.value?.target === null, id: addMenuId }))

function closeMenu(restoreFocus: boolean): void {
  menu.value = undefined
  if (restoreFocus) focusMenuOpener(() => menuOpener)
}

const menuRow = computed(() => rows.value.find(({ id }) => id === menu.value?.target))
const menuLabel = computed(() =>
  menuRow.value ? t.value.studio.menu.label(menuRow.value.name) : t.value.studio.menu.plusLabel
)
const menuItems = computed<MenuItem[]>(() => {
  if (menu.value?.target === null) {
    return toMenuItems(menuEntries(studioAddCommands, t.value, undefined, api.host.id), {
      'studio-add-dev-url': () => studio.showDevUrl(),
      'studio-create': () => void studio.createWithSession()
    })
  }
  const row = menuRow.value
  if (!row) return []
  const { id } = row
  return toMenuItems(
    menuEntries(studioMenuCommands, t.value, { editable: !row.readOnly, hasSession: row.hasSession }, api.host.id),
    {
      'studio-open': () => studio.open(id),
      'studio-assign': () => studio.showAssign(id),
      'studio-new-session': () => studio.newSessionFor(id),
      'studio-remove': () => void studio.remove(id)
    }
  )
})

/** Der Fokus in die Liste, etwa beim Wechsel auf den Reiter. */
function focusList(): void {
  const target =
    list.value?.querySelector<HTMLElement>('[data-studio-prototype][aria-current="true"]') ??
    list.value?.querySelector<HTMLElement>('[data-studio-prototype], [data-studio-unset]')
  target?.focus()
}

/** Pfeiltasten wandern durch Prototypen und nicht eingerichtete Clickdummies. */
function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  const items = [...(list.value?.querySelectorAll<HTMLElement>('[data-studio-prototype], [data-studio-unset]') ?? [])]
  const at = items.indexOf(document.activeElement as HTMLElement)
  if (at < 0) return
  event.preventDefault()
  items[Math.min(items.length - 1, Math.max(0, at + (event.key === 'ArrowDown' ? 1 : -1)))]?.focus()
}

// „Prototyp öffnen“ auf der leeren Studio-Seite (design-studio/16): erst aufklappen, dann der Fokus.
watch(
  () => studio.listRequests,
  () => void nextTick(focusList)
)

defineExpose({ focusList, showAddMenu, addMenu })
</script>

<template>
  <StudioResearch v-if="pool.visible" class="studio-panel" @back="leaveResearch" />
  <StudioIdeas v-else-if="ideas.visible" class="studio-panel" />
  <div v-else class="studio-panel">
    <button type="button" class="button quiet" data-ideate-studio @click="interviews.open()">
      <AppIcon name="chat" />{{ t.studio.interview.open }}
    </button>
    <InterviewList />
    <div class="entries">
      <button type="button" class="button" data-idea-open @click="ideas.show()">
        {{ ideaLabel }}
      </button>
      <button ref="researchEntry" type="button" class="button" data-research-open @click="pool.show()">
        {{ t.studio.pool.entry }}
      </button>
    </div>
    <h3 class="heading">{{ t.studio.heading }}</h3>
    <div ref="list" class="scroller" @keydown="onKeydown">
      <div v-for="[key, job] in studio.repairs" :key="key" class="problem" role="status">
        <p>{{ t.studio.start.pending }} {{ job.session }}</p>
        <button
          type="button"
          class="button"
          :disabled="studio.linking.has(key)"
          data-retry-assignment
          @click="studio.retryLink(key)"
        >
          {{ t.studio.start.retry }}
        </button>
      </div>
      <p v-if="empty" class="empty">{{ t.studio.empty }}</p>
      <ul v-if="rows.length" class="side-items" :aria-label="t.studio.heading">
        <StudioPrototypeRow
          v-for="row in rows"
          :key="row.id"
          :row="row"
          :current="studio.selected === row.id"
          @open="studio.open(row.id)"
          @menu="(x, y, opener) => showMenu(row.id, x, y, opener)"
        />
      </ul>
      <StudioOtherFiles />
    </div>
  </div>
  <ContextMenu
    v-if="menu"
    :id="menu.target === null ? addMenuId : undefined"
    :key="menu.id"
    :items="menuItems"
    :x="menu.x"
    :y="menu.y"
    :label="menuLabel"
    @close="closeMenu"
  />
</template>

<style scoped>
.studio-panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.entries {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 4px 12px 12px;
}
.entries .button {
  flex: auto;
  white-space: normal;
}
.heading {
  padding: 0 12px 6px 20px;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.scroller {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.empty {
  margin: 0;
  padding: 24px;
  color: var(--muted);
  text-align: center;
}

.problem {
  display: grid;
  gap: 1px;
  min-width: 0;
  padding: 6px 8px;
  border-radius: var(--radius-s);
}
</style>
