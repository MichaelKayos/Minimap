<script setup lang="ts">
/**
 * „Features zuordnen“ am Epic (workflow-board/50, Entscheidung 21): Mehrfachauswahl
 * mit Suchfeld (Fokus), einer Liste fester Höhe, die scrollt, und „n ausgewählt“
 * unten. Zuerst die Gruppe „Ohne Epic“, offen; danach je anderes Epic eine
 * zugeklappte Gruppe „In <Epic> (n) · wechseln von dort“. Eine Suche klappt die
 * Gruppen mit Treffern auf, Gewähltes bleibt sichtbar. Pfeil nach unten springt
 * aus dem Suchfeld in die Liste. Geschrieben wird nur die Zeile `epic:`.
 */
import { computed, ref, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNoticesStore } from '../../stores/workflow-notices'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import {
  afterCheck,
  assignArrowTarget,
  assignGroups,
  groupOpen,
  shownInGroup,
  toggledGroups,
  type AssignGroup
} from '../../workflow/assign-features'
import AssignFeatureGroup from './AssignFeatureGroup.vue'
import './choice-list.css'
import DialogCancelButton from './DialogCancelButton.vue'
import { visibleFeatures } from '../../workflow/feature-list'
import WorkflowDialog from './WorkflowDialog.vue'

const props = defineProps<{ epicId: string }>()
const emit = defineEmits<{ close: [] }>()

const board = useWorkflowStateStore()
const boardNotices = useWorkflowNoticesStore()
const navigation = useWorkflowNavigationStore()
const t = useMessages()
const list = useTemplateRef('list')
const search = useTemplateRef('search')

const entry = computed(() => board.config?.epics.find(({ id }) => id === props.epicId))
const epicTitle = computed(() => entry.value?.title ?? props.epicId)
const words = computed(() => t.value.workflow.epic.assign)

const query = ref('')
const checked = ref(new Set<string>())
/** Die Gruppen anderer Epics, die der Nutzer aufgeklappt hat. */
const opened = ref(new Set<string>())
const busy = ref(false)
const problem = ref<string>()

const candidates = computed(() => visibleFeatures(board.features, navigation.showSunset))
const groups = computed(() =>
  assignGroups(candidates.value, board.config?.epics ?? [], props.epicId, words.value.withoutEpic)
)
const total = computed(() => groups.value.reduce((sum, group) => sum + group.features.length, 0))
const hasLoose = computed(() => groups.value.some((group) => !group.epic))
const searching = computed(() => query.value.trim() !== '')
const rows = computed(
  () => new Map(groups.value.map((group) => [group.epic, shownInGroup(group, query.value, checked.value)]))
)
const shown = computed(() => [...rows.value.values()].reduce((sum, one) => sum + one.length, 0))

const isOpen = (group: AssignGroup): boolean =>
  groupOpen(group, { hasLoose: hasLoose.value, searching: searching.value, opened: opened.value })

function toggleGroup(group: AssignGroup, event: Event): void {
  const next = toggledGroups(opened.value, group, (event.target as HTMLDetailsElement).open, searching.value)
  if (next) opened.value = next
}

function check(group: AssignGroup, id: string, on: boolean): void {
  const next = afterCheck({ checked: checked.value, opened: opened.value }, group, id, on)
  checked.value = next.checked
  opened.value = next.opened
}

/** Die Kästchen, die man sieht: nicht in einer zugeklappten Gruppe. */
const visibleInputs = (): HTMLInputElement[] =>
  [...(list.value?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]') ?? [])].filter(
    (input) => !input.closest('details:not([open])')
  )

/** Pfeiltasten in Suche und Liste (`assignArrowTarget`); in der Liste nur auf einem sichtbaren Kästchen. */
function arrow(event: KeyboardEvent, from: number | 'search'): void {
  const to = assignArrowTarget(event.key, from)
  if (to === undefined) return
  event.preventDefault()
  if (to === 'search') search.value?.focus()
  else visibleInputs()[to]?.focus()
}

const fromSearch = (event: KeyboardEvent): void => arrow(event, 'search')

function inList(event: KeyboardEvent): void {
  const at = visibleInputs().indexOf(document.activeElement as HTMLInputElement)
  if (at >= 0) arrow(event, at)
}

async function save(): Promise<void> {
  if (busy.value || !checked.value.size) return
  busy.value = true
  problem.value = undefined
  try {
    const result = await board.epicWork.assign([...checked.value], props.epicId)
    if (!result.ok) {
      problem.value = result.message
      return
    }
    if (result.failed.length) {
      // Was geschrieben ist, steht nach dem Neulesen im Epic: Gewählt bleibt nur, was noch fehlt.
      checked.value = new Set(result.failedIds)
      problem.value = t.value.workflow.epic.notSaved(result.failed)
      return
    }
    emit('close')
    boardNotices.notifyPage(words.value.assigned(result.saved, epicTitle.value))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <WorkflowDialog :title="words.title(epicTitle)" :busy="busy" @close="emit('close')" @submit="save">
    <template v-if="total">
      <input
        ref="search"
        v-model="query"
        type="search"
        class="search assign-search"
        name="filter"
        autofocus
        autocomplete="off"
        :placeholder="words.search(total)"
        :aria-label="words.searchLabel"
        @keydown="fromSearch"
      />
      <div ref="list" class="choice-list scroll" role="group" :aria-label="words.list" @keydown="inList">
        <AssignFeatureGroup
          v-for="group in groups"
          :key="group.epic"
          :group="group"
          :rows="rows.get(group.epic) ?? []"
          :checked="checked"
          :open="isOpen(group)"
          @check="(id, on) => check(group, id, on)"
          @toggle="toggleGroup(group, $event)"
        />
        <p v-if="!shown" class="choice-empty">{{ words.noMatch }}</p>
      </div>
      <p class="assign-foot">
        <span role="status">{{ words.selected(checked.size) }}</span>
        <span>{{ words.onlyOne }}</span>
      </p>
    </template>
    <p v-else class="choice-empty">{{ words.none }}</p>
    <p v-if="problem" class="error" role="alert">{{ problem }}</p>
    <template #actions="{ keys }">
      <DialogCancelButton :shortcut="keys.cancel" :disabled="busy" @click="emit('close')" />
      <button type="submit" class="button primary" :disabled="busy || !checked.size">
        {{ busy ? words.busy : words.submit }} <kbd v-if="!busy">{{ keys.submit }}</kbd>
      </button>
    </template>
  </WorkflowDialog>
</template>
