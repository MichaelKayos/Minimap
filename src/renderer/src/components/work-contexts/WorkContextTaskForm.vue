<script setup lang="ts">
/**
 * Eine Aufgabe in der Kurzansicht anlegen (M15, Ticket 54): Beschreibung und optionale Priorität.
 * Anlegen und Schließen entscheidet `WorkContextBrief.vue`; Esc und Abbrechen schließen. Der Entwurf
 * gehört der Kurzansicht und bleibt darum nach Abbrechen für das nächste Öffnen stehen.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { ENTRY_LIMITS } from '../../../../shared/work-contexts/entries'
import { PRIORITIES, type addTask } from '../../../../shared/work-contexts/tasks'

type Priority = Parameters<typeof addTask>[0]['priority']

defineProps<{ busy: boolean }>()
const emit = defineEmits<{ add: [text: string, priority: Priority]; cancel: [] }>()

const t = useMessages()
const words = computed(() => t.value.workContextStructure.tasks)
const description = defineModel<string>('description', { required: true })
const priority = defineModel<string>('priority', { required: true })

function submit(): void {
  const text = description.value.trim()
  if (text) emit('add', text, priority.value === '' ? undefined : PRIORITIES[Number(priority.value)])
}
</script>

<template>
  <form class="add" @submit.prevent="submit" @keydown.esc.stop.prevent="emit('cancel')">
    <input
      v-model="description"
      type="text"
      :aria-label="words.description"
      :placeholder="words.description"
      :maxlength="ENTRY_LIMITS.label"
    />
    <label>
      <span>{{ words.priority }}</span>
      <select v-model="priority">
        <option value="">{{ words.noPriority }}</option>
        <option v-for="value in PRIORITIES" :key="value" :value="String(value)">
          {{ words.priorityName(value) }}
        </option>
      </select>
    </label>
    <div class="actions">
      <button type="submit" class="button primary small" :disabled="!description.trim() || busy">
        {{ words.add }}
      </button>
      <button type="button" class="button quiet small" @click="emit('cancel')">{{ words.cancel }}</button>
    </div>
  </form>
</template>

<style scoped>
.add {
  display: grid;
  gap: 6px;
}

.add label {
  display: flex;
  gap: 6px;
  align-items: center;
}

.actions {
  display: flex;
  gap: 6px;
}
</style>
