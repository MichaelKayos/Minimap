<script setup lang="ts">
/**
 * Die Arbeitskopien eines Arbeitsstands im Editor (M15, Ticket 75; Clickdummy Weg 02 „Worktrees“):
 * keine, eine oder mehrere, je mit Zustand als Wort und „Aktuell“ bei der aktuellen Arbeitskopie.
 * Eine Zeile öffnet die Ansicht des Worktrees, ohne die aktuelle Arbeitskopie zu wechseln. Fehlende
 * und ersetzte Arbeitskopien bleiben als veraltete Verweise stehen; sie öffnen nichts.
 */
import { computed, onMounted } from 'vue'
import { pathPlatformFor, sameFolder } from '../../../../shared/path-containment'
import type { Assignment } from '../../../../shared/work-contexts/assignments'
import { api } from '../../app/api'
import { useCheckoutNames } from '../../composables/use-checkout-names'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useCheckoutSelectionStore } from '../../stores/checkout-selection'
import { useEnvironmentStore } from '../../stores/environment'
import { useWorkContextAssignmentsStore } from '../../stores/work-context-assignments'
import { useWorktreesStore } from '../../stores/worktrees'
import { viewPathOf } from '../../work-contexts/checkouts'
import AssignmentAdd from './AssignmentAdd.vue'
import './assignment-list.css'

const props = defineProps<{ id: string }>()

const t = useMessages()
const words = computed(() => t.value.workContextAssignments)
const assignments = useWorkContextAssignmentsStore()
const selection = useCheckoutSelectionStore()
const environment = useEnvironmentStore()
const worktrees = useWorktreesStore()
const actions = useSidebarActions()
const { nameOf, choices } = useCheckoutNames()
const platform = pathPlatformFor(api.host.id)

onMounted(() => void assignments.load())

const rows = computed(() => assignments.of(props.id))
/** Zur Wahl: Hauptordner und Worktrees, die diesem Stand noch nicht zugeordnet sind. */
const open = computed(() =>
  choices.value
    .filter((path) => !rows.value.some((row) => row.status !== 'replaced' && sameFolder(row.path, path, platform)))
    .map((path) => ({ value: path, label: nameOf(path) }))
)

/** Der Zustand als Wort, bei der aktuellen Arbeitskopie mit „Aktuell“ davor. */
function statusOf(row: Assignment): string {
  const status = words.value.statuses[row.status]
  return row.status === 'present' && selection.isCurrent(row.path) ? `${words.value.currentShort} · ${status}` : status
}

/** Der Pfad für die Ansicht, wie Git ihn nennt; ohne bekannten Worktree keiner. */
function viewPath(row: Assignment): string | null | undefined {
  const root = environment.environment?.path
  if (row.status !== 'present' || root === undefined) return undefined
  return viewPathOf(row.path, root, worktrees.worktrees, platform)
}
function show(row: Assignment): void {
  const path = viewPath(row)
  if (path !== undefined) void actions.openWorktree(path)
}

const assign = (path: string) => assignments.assign(props.id, path)
</script>

<template>
  <section class="assignment-list" :aria-label="words.checkouts">
    <h2>{{ words.checkouts }}</h2>
    <p v-if="!rows.length" class="empty">{{ words.noCheckouts }}</p>
    <ul v-else>
      <li v-for="row in rows" :key="row.checkoutId" class="item">
        <button v-if="viewPath(row) !== undefined" type="button" class="text-button name" @click="show(row)">
          {{ nameOf(row.path) }}
        </button>
        <span v-else class="name">{{ nameOf(row.path) }}</span>
        <span class="status" :class="{ stale: row.status !== 'present' }">{{ statusOf(row) }}</span>
        <button type="button" class="button small quiet" @click="assignments.unassign(id, row.checkoutId)">
          {{ words.unassign(nameOf(row.path)) }}
        </button>
      </li>
    </ul>
    <AssignmentAdd :options="open" :label="words.checkout" :action="words.assignCheckout" :assign="assign" />
    <p v-if="assignments.problem" role="alert">{{ t.workContexts.problems[assignments.problem.reason] }}</p>
  </section>
</template>
