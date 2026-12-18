<script setup lang="ts">
/**
 * „Session zuordnen …“ bzw. „Session wechseln …“ an einem Prototyp (Q8,
 * design-studio/08): die Sessions der Umgebung mit Statuswort, vorgewählt die
 * zugeordnete, sonst die des Bereichs (`sessions:` von Feature oder Ticket).
 * Die Zuordnung liegt lokal in den App-Daten (N14).
 */
import { computed, ref } from 'vue'
import { receivesStudioFeedback } from '../../../../shared/studio/session-target'
import type { SessionId } from '../../../../shared/brands'
import { useMessages } from '../../composables/use-i18n'
import { sessionStatusWord, statusClass, titleOf } from '../../sessions/status'
import { suggestedSession } from '../../studio/studio-rows'
import { useSessionsStore } from '../../stores/sessions'
import { useStudioStore } from '../../stores/studio'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import './studio-dialog.css'

const props = defineProps<{ prototypeId: string }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const studio = useStudioStore()
const sessionsStore = useSessionsStore()
const workflow = useWorkflowStateStore()

const entry = computed(() => studio.prototypes.find(({ id }) => id === props.prototypeId))
const sessions = computed(() => (sessionsStore.sessions ?? []).filter(({ archived }) => !archived))
const choice = ref<SessionId | undefined>(
  entry.value &&
    suggestedSession(entry.value, sessions.value.filter(receivesStudioFeedback), workflow.features, workflow.tickets)
)
const pending = ref(false)
const canAssign = computed(
  () =>
    !pending.value && sessions.value.some((session) => session.id === choice.value && receivesStudioFeedback(session))
)

async function submit(): Promise<void> {
  if (!choice.value || !canAssign.value) return
  pending.value = true
  const done = await studio.assign(props.prototypeId, choice.value)
  pending.value = false
  if (done) emit('close')
}

function cancel(): void {
  if (!pending.value) emit('close')
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog studio-dialog studio-assign"
    aria-labelledby="studio-assign-title"
    :busy="pending"
    @close="cancel"
  >
    <header class="dialog-heading">
      <div class="heading-text">
        <h1 id="studio-assign-title">{{ t.studio.assign.title }}</h1>
        <p v-if="entry?.name" class="subtitle">{{ entry.name }}</p>
      </div>
      <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="cancel">
        <AppIcon name="close" />
      </button>
    </header>
    <form @submit.prevent="submit">
      <div class="fields">
        <p v-if="!sessions.length" class="empty">{{ t.studio.assign.none }}</p>
        <ul v-else class="choices" role="radiogroup" :aria-labelledby="'studio-assign-title'">
          <li v-for="session in sessions" :key="session.id">
            <label class="choice" :class="statusClass(session.status)">
              <input
                v-model="choice"
                type="radio"
                name="studio-assign"
                :value="session.id"
                :disabled="pending || !receivesStudioFeedback(session)"
              />
              <span class="title">{{ titleOf(session) }}</span>
              <small v-if="!receivesStudioFeedback(session)" class="unavailable">{{
                t.studio.reasons['unsupported-session']
              }}</small>
              <span v-else class="status"
                ><span class="status-dot" aria-hidden="true"></span>{{ sessionStatusWord(session.status) }}</span
              >
            </label>
          </li>
        </ul>
      </div>
      <div class="actions">
        <button type="button" class="button quiet" :disabled="pending" @click="cancel">
          {{ t.studio.assign.cancel }} <kbd>Esc</kbd>
        </button>
        <button type="submit" class="button primary" :disabled="!canAssign">
          {{ t.studio.assign.assign }} <kbd>Enter</kbd>
        </button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.choices {
  display: grid;
  gap: 2px;
  max-height: 320px;
  margin: 0;
  padding: 4px;
  overflow: auto;
  list-style: none;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.choice {
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
  padding: 6px 8px;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.choice:hover {
  background: var(--hover);
}

.title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.unavailable {
  grid-column: 2/-1;
  color: var(--muted);
}

.status {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  color: var(--muted);
  font-size: var(--text-s);
}

.empty {
  margin: 0;
  color: var(--muted);
}
</style>
