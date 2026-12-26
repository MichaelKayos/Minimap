<script setup lang="ts" generic="Value extends string">
/** Ein Filter oder die Sortierung über einer Liste: nennt sich selbst, solange nichts gewählt ist, sonst die Wahl. Öffnet die Liste des Handys. */
import { ChevronDown } from '@lucide/vue'
import { computed } from 'vue'
import { useRemoteText } from '../../composables/use-remote-text'
import { selectValue } from '../../composer/select-value'

const props = defineProps<{
  label: string
  value: Value | undefined
  options: { value: Value; name: string }[]
  /** Eines gilt immer, sonst das erste: Dann gibt es kein „Alle“, und solange das erste gilt, steht nur das Zeichen da. */
  always?: boolean
}>()
const emit = defineEmits<{ pick: [value: Value | undefined] }>()
defineSlots<{ icon?(): unknown }>()
const t = useRemoteText()
const chosen = computed(() => props.options.find(({ value }) => value === props.value))
const plain = computed(() => props.always && chosen.value === props.options[0])
const pick = (event: Event): void =>
  emit('pick', props.options.find(({ value }) => value === selectValue(event))?.value)
</script>

<template>
  <span class="chip" :class="{ on: chosen && !plain }">
    <slot name="icon" />
    <span v-if="!plain" aria-hidden="true">{{ chosen?.name ?? label }}</span>
    <ChevronDown :size="14" aria-hidden="true" />
    <select :aria-label="label" :value="chosen?.value ?? ''" @change="pick">
      <option v-if="!always" value="">{{ t.all }}</option>
      <option v-for="item in options" :key="item.value" :value="item.value">{{ item.name }}</option>
    </select>
  </span>
</template>

<style scoped>
.chip {
  position: relative;
  display: inline-flex;
  flex: none;
  gap: 6px;
  align-items: center;
  height: 34px;
  padding: 0 12px;
  font-size: var(--text-m);
  white-space: nowrap;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-round);
}

.chip :deep(svg) {
  flex: none;
  color: var(--muted);
}

.on {
  background: var(--selected);
  border-color: var(--line-accent);
}

.chip:has(select:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}

/* Höher als der sichtbare Knopf: Der Finger trifft auch knapp daneben. */
select {
  position: absolute;
  inset: -6px 0;
  width: 100%;
  opacity: 0;
  cursor: pointer;
}
</style>
