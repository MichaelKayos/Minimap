<script setup lang="ts">
/**
 * Ein Abschnitt im Inhalt des Editors (M15, Ticket 53, 54; Clickdummy `content`): Kopf mit Namen
 * und Stift. Lesbar steht der Text da, die offenen Aufgaben mit Kästchen und Priorität; zum
 * Bearbeiten `WorkContextSectionEdit.vue`. Seit Ticket 61 steht über einem Eintrag, wenn seine
 * heutige Fassung ein Agent angab oder Minimap erfasste.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useEntryOrigin } from '../../composables/use-entry-origin'
import type { EditorSection } from '../../work-contexts/editor'
import AppIcon from '../ui/AppIcon.vue'
import WorkContextSectionEdit from './WorkContextSectionEdit.vue'
import WorkContextTasks from './WorkContextTasks.vue'

const props = defineProps<{ id: string; revision: number; section: EditorSection; name: string; editing: boolean }>()
const emit = defineEmits<{ toggle: [] }>()

const t = useMessages()
const text = computed(() => t.value.workContexts.editor)
const headingId = computed(() => `section-${props.id}-${props.section.key}`)
/** Die offenen Aufgaben zeigt der lesbare Abschnitt als Liste zum Abhaken. */
const tasks = computed(() => props.section.key === 'open-tasks' && !props.editing)
const originLabel = useEntryOrigin(() => props.id)
</script>

<template>
  <section class="section" :aria-labelledby="headingId">
    <div class="head">
      <h2 :id="headingId">{{ name }}</h2>
      <button
        type="button"
        class="icon-button square"
        :aria-pressed="editing"
        :aria-label="text.editSection(name)"
        :title="text.editSection(name)"
        @click="emit('toggle')"
      >
        <AppIcon name="rename" />
      </button>
    </div>
    <WorkContextTasks v-if="tasks" :id="id" />
    <WorkContextSectionEdit v-else-if="editing" :id="id" :revision="revision" :section="section" :name="name" />
    <template v-else>
      <p v-if="!section.entries.length" class="notice">{{ t.workContextStructure.structure.noEntry }}</p>
      <div v-for="entry in section.entries" :key="entry.id" class="read">
        <small v-if="originLabel(entry.id)" class="origin">{{ originLabel(entry.id) }}</small>
        <p>{{ entry.text }}</p>
      </div>
    </template>
  </section>
</template>

<style scoped>
.section {
  display: grid;
  gap: 8px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--line);
}

.head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.head h2 {
  margin: 0;
  font-size: var(--text-l);
}

.head [aria-pressed='true'] {
  color: var(--text);
  background: var(--selected);
}

.read p {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.notice {
  margin: 0;
}

.origin {
  display: block;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
