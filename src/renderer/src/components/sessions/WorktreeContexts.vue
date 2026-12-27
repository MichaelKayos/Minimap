<script setup lang="ts">
/**
 * Die Arbeitsstände einer Arbeitskopie in ihrer Ansicht (M15, Ticket 75; Clickdummy Weg 02
 * „Verknüpfte Arbeitsstände“): keiner, einer oder mehrere, je mit Zustand als Wort. Eine Zeile
 * öffnet den Editor des Stands, „Zuordnen“ verknüpft einen weiteren. Zuordnen ändert weder Besitzer
 * noch Branch noch Ticketstatus; ein ersetzter Verweis am selben Pfad gehört nicht hierher.
 * „Neuer Arbeitsstand“ legt einen Stand an und ordnet ihn dieser Kopie zu, auch wenn kein
 * anderer Stand mehr zur Wahl steht.
 */
import { computed, onMounted, ref } from 'vue'
import type { Assignment } from '../../../../shared/work-contexts/assignments'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useWorkContextAssignmentsStore } from '../../stores/work-context-assignments'
import { useWorkContextsStore } from '../../stores/work-contexts'
import { checkoutPath } from '../../work-contexts/checkouts'
import AssignmentAdd from '../work-contexts/AssignmentAdd.vue'
import WorkContextCreate from '../work-contexts/WorkContextCreate.vue'
import '../work-contexts/assignment-list.css'

const props = defineProps<{
  /** Der Worktree, wie Git ihn nennt; `null` der Hauptordner. */
  path: string | null
  environmentPath: string
  missing: boolean
}>()

const t = useMessages()
const words = computed(() => t.value.workContextAssignments)
const assignments = useWorkContextAssignmentsStore()
const contexts = useWorkContextsStore()
const actions = useSidebarActions()

onMounted(() => {
  void assignments.load()
  if (!contexts.loaded) void contexts.load()
})

const folder = computed(() => checkoutPath(props.path, props.environmentPath))
const rows = computed(() => assignments.at(folder.value))
/** Zur Wahl: die Stände der Liste (ohne Archiv), die hier noch nicht zugeordnet sind. */
const open = computed(() =>
  contexts.contexts
    .filter((item) => !rows.value.some((row) => row.contextId === item.id))
    .map((item) => ({ value: item.id, label: item.title }))
)

/** Der Zustand des Stands als Wort, bei fehlender Kopie mit ihrem Zustand dazu. */
function stateOf(row: Assignment): string {
  const state = t.value.workContexts.states[row.state]
  return row.status === 'present' ? state : `${state} · ${words.value.statuses[row.status]}`
}
const assign = (id: string) => assignments.assign(id, folder.value)
const creating = ref(false)
async function created(id: string): Promise<void> {
  creating.value = false
  await assign(id)
}
</script>

<template>
  <section class="assignment-list worktree-contexts" :aria-label="words.contexts">
    <h2>{{ words.contexts }}</h2>
    <p v-if="!rows.length" class="empty">{{ words.noContexts }}</p>
    <ul v-else>
      <li v-for="row in rows" :key="row.contextId">
        <button type="button" class="text-button name" @click="actions.openWorkContext(row.contextId)">
          {{ row.title }}
        </button>
        <span class="status">{{ stateOf(row) }}</span>
        <button type="button" class="button small quiet" @click="assignments.unassign(row.contextId, row.checkoutId)">
          {{ words.unassign(row.title) }}
        </button>
      </li>
    </ul>
    <div v-if="!missing" class="add-row">
      <AssignmentAdd :options="open" :label="words.context" :action="words.assign" :assign="assign" />
      <button type="button" class="button small" @click="creating = true">{{ t.workContexts.newContext }}</button>
    </div>
    <WorkContextCreate v-if="creating" @created="created" @cancel="creating = false" />
    <p v-if="assignments.problem" role="alert">{{ t.workContexts.problems[assignments.problem.reason] }}</p>
  </section>
</template>

<style scoped>
.worktree-contexts {
  margin: 8px 0 12px;
}

.add-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
</style>
