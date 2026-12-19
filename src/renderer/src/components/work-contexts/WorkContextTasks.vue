<script setup lang="ts">
/**
 * Die offenen Aufgaben im Inhalt des Editors, solange der Abschnitt lesbar dasteht (M15, Ticket 54;
 * Clickdummy `content`): je Aufgabe ein Kästchen und die Priorität, darunter „Aufgabe anlegen“.
 * Wie in der Kurzansicht rechts ändert das den bestätigten Inhalt sofort (`use-work-context-tasks.ts`).
 * Die Kurzansicht nutzt denselben Teil; „Noch keine Aufgaben“ steht dort beim Fortschritt (`empty`).
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextTasks } from '../../composables/use-work-context-tasks'
import WorkContextTaskForm from './WorkContextTaskForm.vue'
import WorkContextTaskList from './WorkContextTaskList.vue'

const props = withDefaults(defineProps<{ id: string; empty?: boolean }>(), { empty: true })

const t = useMessages()
const words = computed(() => t.value.workContextStructure.tasks)
const { editable, openTasks, adding, description, priority, busy, refused, add, complete } = useWorkContextTasks(
  () => props.id
)
</script>

<template>
  <div class="work-context-tasks">
    <WorkContextTaskList v-if="openTasks.length" :tasks="openTasks" :editable="editable" @complete="complete" />
    <p v-else-if="empty" class="notice">{{ words.none }}</p>
    <WorkContextTaskForm
      v-if="adding"
      v-model:description="description"
      v-model:priority="priority"
      :busy="busy"
      @add="add"
      @cancel="adding = false"
    />
    <button v-else-if="editable" type="button" class="button small add-task" @click="adding = true">
      {{ words.add }}
    </button>
    <p v-if="refused" class="notice" role="alert">{{ refused }}</p>
  </div>
</template>

<style scoped>
.work-context-tasks {
  display: grid;
  gap: 8px;
}

.work-context-tasks .notice {
  margin: 0;
}

.add-task {
  justify-self: start;
}
</style>
