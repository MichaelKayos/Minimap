<script setup lang="ts">
/**
 * Eine Auswahl im Composer: sieht aus wie dessen Knöpfe in der App, öffnet aber die Liste des Handys. Das Auswahlfeld
 * liegt unsichtbar über dem Knopf und trägt den Namen; sichtbar ist nur der gewählte Wert.
 */
import { ChevronDown } from '@lucide/vue'
import { selectValue } from '../../composer/select-value'

defineProps<{
  label: string
  value: string
  /** Der gewählte Wert als Wort. */
  shown: string
  disabled?: boolean
  /** Auf schmalen Geräten nur das Zeichen, wie in der App. */
  compact?: boolean
  /** Außerhalb des Composers: Ein Pfeil zeigt, dass sich der Wert ändern lässt. */
  arrow?: boolean
}>()
defineEmits<{ pick: [value: string] }>()
defineSlots<{ default(): unknown; icon?(): unknown }>()
</script>

<template>
  <span class="choice" :class="{ compact, disabled }">
    <slot name="icon" />
    <span class="truncate" aria-hidden="true">{{ shown }}</span>
    <ChevronDown v-if="arrow" aria-hidden="true" />
    <select :aria-label="label" :value="value" :disabled="disabled" @change="$emit('pick', selectValue($event))">
      <slot />
    </select>
  </span>
</template>

<style scoped>
.choice {
  position: relative;
  display: inline-flex;
  flex: 0 1 auto;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 44px;
  height: 44px;
  box-sizing: border-box;
  padding: 0 6px;
  color: var(--composer-label);
  font-size: var(--text-m);
  border-radius: var(--radius-m);
}

.choice.disabled {
  opacity: 0.6;
}

.choice:has(select:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

select {
  position: absolute;
  inset: 0;
  width: 100%;
  opacity: 0;
  cursor: pointer;
}

@media (max-width: 380px) {
  .compact > .truncate {
    display: none;
  }
}
</style>
