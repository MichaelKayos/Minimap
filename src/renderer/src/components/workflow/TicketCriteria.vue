<script setup lang="ts">
/**
 * Die Abnahmekriterien in den Ticket-Details: Fortschritt, Haken, Entfernen
 * (mit „Rückgängig“) und ein Feld für ein neues Kriterium. `readOnly`:
 * geschlossen, archiviert oder im eingestellten Feature; dann nur die Liste.
 */
import { computed } from 'vue'
import type { Criterion, Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNoticesStore } from '../../stores/workflow-notices'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'
import CriterionPlan from './CriterionPlan.vue'
import AppIcon from '../ui/AppIcon.vue'
import { criteriaProgress, criterionChecked, restoredCriterion } from '../../workflow/ticket-view'

const props = defineProps<{ ticket: Ticket; readOnly: boolean; busy: boolean }>()
const board = useWorkflowStateStore()
const boardNotices = useWorkflowNoticesStore()
const writes = useWorkflowWritesStore()
const t = useMessages()

const criteria = computed(() => criteriaProgress(props.ticket.criteria))
const checkedCount = computed(() => criteria.value.checked)
/** Nur zur Anzeige: Anteil geprüfter Kriterien für den Balken. */
const progress = computed(() => criteria.value.percent)

/** Was im Feld für ein neues Kriterium steht; bei den Details, damit es einen Wechsel des Reiters übersteht. */
const newCriterion = defineModel<string>('draft', { required: true })
const cannotAdd = computed(() => !newCriterion.value.trim() || props.busy)
function addCriterion(): void {
  const label = newCriterion.value.trim()
  if (!label) return
  void writes.update(props.ticket.path, { kind: 'addCriterion', label }).then((done) => {
    if (done) newCriterion.value = ''
  })
}

/** Entfernen schreibt sofort; „Rückgängig“ fügt das Kriterium wieder an, mit seinem Haken. */
function removeCriterion(index: number, criterion: Criterion): void {
  const path = props.ticket.path
  const { label, checked } = criterion
  void writes.update(
    path,
    { kind: 'removeCriterion', index, label },
    {
      text: t.value.workflow.ticketDetails.removedCriterion(label),
      error: false,
      action: {
        kind: 'undoRemove',
        label: t.value.workflow.undo.action,
        run: () => {
          boardNotices.dismissNotice()
          void writes
            .update(path, { kind: 'addCriterion', label, ...(criterion.plan && { plan: criterion.plan }) })
            .then((done) => {
              const at = restoredCriterion(board.tickets, path, label)
              if (done && checked && at >= 0)
                void writes.update(path, { kind: 'criterion', index: at, label, checked: true })
            })
        }
      }
    }
  )
}

/* Scheitert das Speichern, zeigt der Haken wieder, was in der Datei steht. */
async function setCriterion(event: Event, index: number, label: string): Promise<void> {
  const box = event.target as HTMLInputElement
  await writes.update(props.ticket.path, { kind: 'criterion', index, label, checked: box.checked })
  box.checked = criterionChecked(board.ticket, index, label)
}
</script>

<template>
  <section class="section" aria-labelledby="ticket-criteria">
    <div class="section-head">
      <h3 id="ticket-criteria">{{ t.workflow.ticket.criteria }}</h3>
      <small v-if="ticket.criteria.length" class="count">
        {{ t.workflow.ticket.criteriaCount(checkedCount, ticket.criteria.length) }}
      </small>
    </div>
    <div v-if="ticket.criteria.length" class="progress" aria-hidden="true">
      <span :style="{ width: `${progress}%` }"></span>
    </div>
    <ul class="rows criteria">
      <li
        v-for="(criterion, index) in ticket.criteria"
        :key="`${ticket.path}:${index}:${criterion.label}`"
        :class="{ done: criterion.checked }"
      >
        <label>
          <input
            type="checkbox"
            :checked="criterion.checked"
            :disabled="readOnly || busy"
            @change="setCriterion($event, index, criterion.label)"
          />
          <span>{{ criterion.label }}</span>
        </label>
        <button
          v-if="!readOnly"
          type="button"
          class="icon-button row-action"
          :aria-label="t.workflow.ticket.removeCriterion(criterion.label)"
          :title="t.workflow.ticket.removeCriterion(criterion.label)"
          :disabled="busy"
          @click="removeCriterion(index, criterion)"
        >
          <AppIcon name="close" />
        </button>
        <CriterionPlan :path="ticket.path" :criterion="criterion" :index="index" :busy="busy" :read-only="readOnly" />
      </li>
    </ul>
    <form v-if="!readOnly" class="manual" @submit.prevent="addCriterion">
      <label class="visually-hidden" for="ticket-new-criterion">{{ t.workflow.ticket.newCriterion }}</label>
      <input
        id="ticket-new-criterion"
        v-model="newCriterion"
        type="text"
        maxlength="500"
        :placeholder="t.workflow.ticket.newCriterion"
      />
      <button type="submit" class="button" :disabled="cannotAdd">
        <AppIcon name="plus" /> {{ t.workflow.ticket.addCriterion }}
      </button>
    </form>
  </section>
</template>

<style scoped>
.progress {
  height: 4px;
  overflow: hidden;
  background: var(--line);
  border-radius: var(--radius-round);
}

.progress span {
  display: block;
  height: 100%;
  background: var(--accent);
  border-radius: inherit;
  transition: width 0.2s ease;
}

@media (prefers-reduced-motion: reduce) {
  .progress span {
    transition: none;
  }
}

.criteria li {
  flex-wrap: wrap;
  row-gap: 0;
}
.criteria label {
  display: flex;
  flex: 1;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  padding: 6px 0;
  line-height: 20px;
  overflow-wrap: anywhere;
  cursor: pointer;
}

.criteria input {
  margin: 4px 0 0;
}

.criteria input:disabled,
.criteria input:disabled + span {
  cursor: default;
}

.criteria .done label span {
  color: var(--muted);
}
</style>
