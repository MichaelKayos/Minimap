<script setup lang="ts">
/**
 * „Feature einstellen“: zuerst, was mit den offenen Tickets geschieht, dann
 * der optionale Grund (.scratch/workflow-board/issues/16-features-einstellen.md).
 * Geöffnet wird er aus „Feature bearbeiten“; Abbrechen führt dorthin zurück.
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'
import AppIcon from '../ui/AppIcon.vue'
import { affectedTickets } from '../../workflow/feature-dialogs'
import WorkflowDialog from './WorkflowDialog.vue'

const emit = defineEmits<{ close: [] }>()

const board = useWorkflowStateStore()
const workflowDialogs = useWorkflowDialogsStore()
const writes = useWorkflowWritesStore()
const t = useMessages()

const reason = ref('')
const busy = ref(false)
const problem = ref<string>()
const summary = computed(() => affectedTickets(board.featureTickets))
const affected = computed(() => summary.value.affected)
const shown = computed(() => summary.value.shown)
const more = computed(() => summary.value.more)
/** Nach dem Einstellen führt das Schließen nicht zurück in „Bearbeiten“. */
let finished = false

async function confirm(): Promise<void> {
  const id = board.featureId
  if (busy.value || !id) return
  busy.value = true
  problem.value = undefined
  try {
    // Schreiben ist wiederholbar: Ein zweiter Versuch macht weiter, wo der erste stehen blieb.
    const result = await writes.setSunset(id, reason.value)
    if (result.ok) {
      finished = true
      emit('close')
    } else problem.value = result.message
  } finally {
    busy.value = false
  }
}

/** Zurück zu „Feature bearbeiten“, aus dem dieser Dialog kam. */
function back(): void {
  if (finished) return
  finished = true
  emit('close')
  workflowDialogs.show({ kind: 'edit-feature' })
}
</script>

<template>
  <WorkflowDialog :title="t.workflow.sunset.title" :busy="busy" @close="back" @submit="confirm">
    <div class="field">
      <span class="caption">{{ t.workflow.sunset.folder }}</span>
      <p class="path">{{ board.feature?.path }}/</p>
    </div>
    <div id="sunset-consequence" class="consequence">
      <p>{{ t.workflow.sunset.openTickets(affected.length) }}</p>
      <ul v-if="affected.length" class="affected">
        <li v-for="ticket in shown" :key="ticket.path">
          <span class="number">#{{ ticket.number }}</span> <span class="ticket-title">{{ ticket.title }}</span>
        </li>
        <li v-if="more > 0" class="more">{{ t.workflow.sunset.more(more) }}</li>
      </ul>
    </div>
    <label class="field">
      <span class="caption">{{ t.workflow.sunset.reason }} <small>{{ t.workflow.sunset.optional }}</small></span>
      <textarea v-model="reason" rows="3" maxlength="500" autofocus aria-describedby="sunset-reason-hint"></textarea>
      <small id="sunset-reason-hint">{{ t.workflow.sunset.reasonHint }}</small>
    </label>
    <p class="hint">{{ t.workflow.sunset.hint(affected.length) }}</p>
    <div v-if="problem" class="error-row">
      <p class="error" role="alert">{{ problem }}</p>
      <button type="button" class="button quiet" :disabled="busy" @click="confirm">
        {{ t.workflow.sunset.retry }}
      </button>
    </div>
    <template #actions="{ keys }">
      <button type="button" class="button quiet" :disabled="busy" @click="back">
        {{ t.workflow.cancel }} <kbd>{{ keys.cancel }}</kbd>
      </button>
      <!-- Ohne offene Tickets ist Einstellen ganz umkehrbar: dann kein roter Knopf. -->
      <button
        type="submit"
        class="button"
        :class="{ danger: affected.length > 0 }"
        :disabled="busy"
        aria-describedby="sunset-consequence"
      >
        <AppIcon name="archive" /> {{ busy ? t.workflow.sunset.busy : t.workflow.sunset.confirm }}
        <kbd v-if="!busy">{{ keys.submit }}</kbd>
      </button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
.consequence {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  gap: 6px;
}

.consequence p {
  margin: 0;
  font-weight: 600;
}

.affected {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.affected li {
  display: flex;
  gap: 8px;
  min-width: 0;
}

.number {
  flex: none;
  color: var(--muted);
  font: var(--text-s) / 1.6 var(--mono);
  font-variant-numeric: tabular-nums;
}

.ticket-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.more {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
