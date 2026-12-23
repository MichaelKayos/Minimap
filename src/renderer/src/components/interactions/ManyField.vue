<script setup lang="ts">
/**
 * Das Blatt „Mehrfachauswahl“ im Compose-Baum (agent-driven-interactions/45): native Kontrollkästchen, gewählt in
 * der Reihenfolge der Einträge. Jede Änderung geht als lokale Auswahl des Blatts an den Hauptprozess; nichts sendet.
 * Wie viele gewählt sind, steht als Wort daneben; eine leere Wahl ist erlaubt, senden lässt sie der Rahmen nicht.
 */
import { computed } from 'vue'
import type { ComposeLeaf } from '../../../../shared/interactions/quick/compose-tree'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{
  leaf: ComposeLeaf & { kind: 'many' }
  label: string
  value?: readonly string[] | undefined
  disabled?: boolean
}>()
const emit = defineEmits<{ pick: [value: string[]] }>()

const t = useMessages()
const chosen = computed(() => new Set(props.value ?? []))

function toggle(optionId: string, on: boolean): void {
  if (props.disabled) return
  const next = props.leaf.options
    .map((option) => option.id)
    .filter((id) => (id === optionId ? on : chosen.value.has(id)))
  emit('pick', next)
}

const checked = (event: Event): boolean => event.target instanceof HTMLInputElement && event.target.checked
</script>

<template>
  <fieldset class="many-field" data-test="leaf-many" :data-field="leaf.id" :disabled="disabled">
    <legend dir="auto">
      {{ label }}<span v-if="leaf.optional" class="quiet"> · {{ t.interactions.compose.optional }}</span>
      <span class="quiet"> · {{ t.interactions.fields.picked(chosen.size, leaf.options.length) }}</span>
    </legend>
    <label v-for="option in leaf.options" :key="option.id" class="option" :class="{ chosen: chosen.has(option.id) }">
      <input
        type="checkbox"
        :value="option.id"
        :checked="chosen.has(option.id)"
        @change="toggle(option.id, checked($event))"
      />
      <span class="text">
        <span class="label" dir="auto">{{ option.label }}</span>
        <span v-if="option.description" class="description" dir="auto">{{ option.description }}</span>
      </span>
    </label>
  </fieldset>
</template>

<style scoped>
.many-field {
  display: grid;
  gap: 6px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

legend {
  margin-bottom: 4px;
  padding: 0;
}

.option {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
}

.option:hover {
  border-color: var(--line-hover);
}

.option.chosen {
  border-color: var(--line-accent);
  background: var(--selected);
}

.many-field:disabled .option {
  cursor: default;
}

.option input {
  margin: 2px 0 0;
}

.text {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 8px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.quiet,
.description {
  color: var(--muted);
  font-size: var(--text-s);
}

.description {
  flex-basis: 100%;
}
</style>
