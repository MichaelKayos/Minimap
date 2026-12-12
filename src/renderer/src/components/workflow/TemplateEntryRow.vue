<script setup lang="ts">
/**
 * Eine Zeile je Einstieg im Editor des Reiters „Vorlagen“: angeboten?, was
 * dort Standard ist, und „Zum Standard machen“, wo das geht.
 */
import { computed } from 'vue'
import type { TemplateEntry } from '../../../../shared/workflow/templates'
import { useMessages } from '../../composables/use-i18n'
import TemplateChip from './TemplateChip.vue'

const props = defineProps<{
  row: { entry: TemplateEntry; on: boolean; standard: boolean; text: string | undefined; canMake: boolean }
}>()
const emit = defineEmits<{ toggle: [on: boolean]; makeDefault: [] }>()

const t = useMessages()
const words = computed(() => t.value.workflow.templates.manage)
const name = computed(() => words.value.entryNames[props.row.entry])
</script>

<template>
  <div class="entry-row" :class="{ on: row.on }">
    <label class="entry-toggle">
      <input
        type="checkbox"
        :checked="row.on"
        :aria-label="words.offer(name)"
        @change="emit('toggle', ($event.target as HTMLInputElement).checked)"
      />
      {{ name }}
    </label>
    <span class="entry-state">
      <TemplateChip v-if="row.standard" standard>{{ words.standard }}</TemplateChip>
      <span v-if="row.text" class="muted">{{ row.text }}</span>
      <button
        v-if="row.canMake"
        type="button"
        class="link"
        :aria-label="words.makeDefaultLabel(name)"
        @click="emit('makeDefault')"
      >
        {{ words.makeDefault }}
      </button>
    </span>
  </div>
</template>

<style scoped>
.entry-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 12px;
  min-height: 32px;
  padding: 2px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.entry-row + .entry-row {
  margin-top: 4px;
}

.entry-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--text-m);
  cursor: pointer;
}

.entry-row:not(.on) .entry-toggle {
  color: var(--muted);
}

.entry-toggle input {
  width: 16px;
  height: 16px;
  margin: 0;
}

.entry-state {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  font-size: var(--text-s);
}

.muted {
  color: var(--muted);
}

/* „Zum Standard machen“: ein Knopf, der wie ein Verweis aussieht. */
.link {
  padding: 0;
  color: var(--accent);
  font: inherit;
  text-decoration: underline;
  text-underline-offset: 2px;
  background: none;
  border: 0;
  cursor: pointer;
}

.link:hover {
  color: var(--text);
}
</style>
