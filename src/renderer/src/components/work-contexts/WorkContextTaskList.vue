<script setup lang="ts">
/** Die offenen Aufgaben der Kurzansicht zum Abhaken, mit optionaler Priorität (M15, Ticket 54). */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { WorkContextEntry } from '../../../../shared/work-contexts/entries'
import type { parseTask } from '../../../../shared/work-contexts/tasks'

type Task = ReturnType<typeof parseTask> & { entry: WorkContextEntry }

defineProps<{ tasks: readonly Task[]; editable: boolean }>()
const emit = defineEmits<{ complete: [entry: WorkContextEntry] }>()

const t = useMessages()
const words = computed(() => t.value.workContextStructure.tasks)
</script>

<template>
  <ul class="tasks">
    <li v-for="task in tasks" :key="task.entry.id">
      <label>
        <input
          type="checkbox"
          :aria-label="words.done(task.text)"
          :disabled="!editable"
          @change="emit('complete', task.entry)"
        />
        <span v-if="task.priority !== undefined" class="priority">{{ words.priorityName(task.priority) }}</span>
        <span>{{ task.text }}</span>
      </label>
    </li>
  </ul>
</template>

<style scoped>
.tasks {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.tasks label {
  display: flex;
  gap: 6px;
  align-items: baseline;
}

.priority {
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
}
</style>
