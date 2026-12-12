<script setup lang="ts">
/**
 * „Epic löschen?“ (workflow-board/50): sagt, wie viele Features zurück in die
 * Übersicht kommen und aus welchen `spec.md` die Zeile `epic:` verschwindet;
 * ihre Tickets bleiben unverändert. Scheitert eine `spec.md` (inzwischen
 * geändert), ist der Eintrag trotzdem entfernt, und der Hinweis nennt das Feature.
 */
import { computed, nextTick, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNoticesStore } from '../../stores/workflow-notices'
import WorkflowDialog from './WorkflowDialog.vue'

const props = defineProps<{ epicId: string }>()
const emit = defineEmits<{ close: [] }>()

const board = useWorkflowStateStore()
const boardNotices = useWorkflowNoticesStore()
const t = useMessages()

const entry = computed(() => board.config?.epics.find(({ id }) => id === props.epicId))
/** Der Titel, wie er beim Öffnen war: Nach dem Löschen gibt es den Eintrag nicht mehr. */
const title = entry.value?.title ?? props.epicId
/** Das Feature steht in der Liste, solange das Epic noch gilt; danach nicht mehr. */
const members = ref(
  board.features.filter((one) => one.epic === props.epicId).map(({ id, title: name }) => ({ id, title: name }))
)
const busy = ref(false)
const problem = ref<string>()

const words = computed(() => t.value.workflow.epic.delete)

async function remove(): Promise<void> {
  if (busy.value) return
  busy.value = true
  problem.value = undefined
  try {
    const result = await board.epicWork.removeEpic(props.epicId)
    if (!result.ok) {
      problem.value = result.message
      return
    }
    emit('close')
    boardNotices.notifyPage(
      result.failed.length ? words.value.partial(title, result.failed) : words.value.deleted(title, result.members)
    )
    // Die Seite des Epics ist weg: Der Fokus gehört auf die Überschrift der Übersicht.
    void nextTick(() => document.getElementById('features-title')?.focus())
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <WorkflowDialog :title="words.title(title)" :busy="busy" @close="emit('close')" @submit="remove">
    <template v-if="members.length">
      <p class="question">{{ words.question(members.length) }}</p>
      <ul class="affected">
        <li v-for="member in members" :key="member.id">
          <span>{{ member.title }}</span>
          <code>{{ member.id }}/spec.md</code>
        </li>
      </ul>
      <p class="detail">{{ words.detail(epicId) }}</p>
    </template>
    <p v-else class="question">{{ words.questionEmpty }}</p>
    <p v-if="problem" class="error" role="alert">{{ problem }}</p>
    <template #actions="{ keys }">
      <button type="button" class="button quiet" autofocus :disabled="busy" @click="emit('close')">
        {{ t.workflow.cancel }} <kbd>{{ keys.cancel }}</kbd>
      </button>
      <button type="submit" class="button danger" :disabled="busy">{{ busy ? words.busy : words.confirm }}</button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
.question,
.detail {
  margin: 0;
}

.detail {
  color: var(--muted);
  font-size: var(--text-m);
}

.affected {
  margin: 0;
  padding: 8px 12px;
  list-style: none;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  font-size: var(--text-m);
}

.affected li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 2px 0;
}

.affected code {
  color: var(--hidden);
  font-family: var(--mono);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}
</style>
