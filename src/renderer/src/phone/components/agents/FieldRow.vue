<script setup lang="ts" generic="Value extends string">
/** Eine Angabe zur Wahl: links ihr Name, rechts der Wert. Die ganze Zeile öffnet die Liste des Handys. */
import { ChevronDown } from '@lucide/vue'
import { computed } from 'vue'
import { selectValue } from '../../composer/select-value'

const props = defineProps<{ label: string; value: Value; options: { value: Value; name: string }[] }>()
const emit = defineEmits<{ pick: [value: Value] }>()
const shown = computed(() => props.options.find(({ value }) => value === props.value)?.name ?? props.value)
function pick(event: Event): void {
  const found = props.options.find(({ value }) => value === selectValue(event))
  if (found) emit('pick', found.value)
}
</script>

<template>
  <div class="row">
    <span>{{ label }}</span>
    <span class="value" aria-hidden="true"><span>{{ shown }}</span><ChevronDown :size="16" /></span>
    <select :aria-label="label" :value="value" @change="pick">
      <option v-for="item in options" :key="item.value" :value="item.value">{{ item.name }}</option>
    </select>
  </div>
</template>

<style scoped>
.row {
  position: relative;
  display: flex;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;
}

.value {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  min-width: 0;
  color: var(--muted);
  text-align: right;
}

.value svg {
  flex: none;
}

/* Gesperrt lässt sich nichts wählen; der Wert bleibt lesbar. */
.row:has(select:disabled) svg {
  display: none;
}

.row:has(select:focus-visible) {
  outline: 2px solid var(--accent);
  border-radius: var(--radius-m);
}

select {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
</style>
