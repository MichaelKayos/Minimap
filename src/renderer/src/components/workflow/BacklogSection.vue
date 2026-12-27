<script setup lang="ts">
/**
 * Ein Abschnitt des Feature Backlogs mit Überschrift als Schalter: „Epics“
 * (mit einem Satz zur Erklärung, im Inhalt) und „Weitere Features“. Eingeklappt
 * bleibt die Überschrift lesbar: die Zahl und, wenn etwas los ist, die Chips
 * „braucht dich“ und „läuft“ des Inhalts. Zustand und Speicher beim Aufrufer.
 */
import { computed } from 'vue'
import type { AttentionCounts } from '../../../../shared/workflow/board'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import EpicChips from './EpicChips.vue'

const props = defineProps<{ id: string; title: string; count: number; open: boolean; attention: AttentionCounts }>()
const emit = defineEmits<{ toggle: [] }>()

const t = useMessages()
const toggleLabel = computed(() => t.value.workflow.features.epics.toggle(props.title, props.open))
</script>

<template>
  <section class="section" :class="{ collapsed: !open }" :aria-labelledby="`section-${id}`">
    <div class="section-head">
      <h2 :id="`section-${id}`">
        <button
          type="button"
          class="section-toggle"
          :aria-expanded="open"
          :aria-controls="`section-body-${id}`"
          :title="toggleLabel"
          @click="emit('toggle')"
        >
          <AppIcon name="right" class="chev" />
          <span>{{ title }}</span>
          <span class="count">{{ count }}</span>
        </button>
      </h2>
      <slot name="entry" />
      <EpicChips v-if="!open" :attention="attention" class="head-chips" />
    </div>
    <div :id="`section-body-${id}`" :hidden="!open">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.section + .section {
  margin-top: 28px;
}

.section.collapsed + .section {
  margin-top: 8px;
}

.section-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  margin: 8px 0 4px;
}

.section-head h2 {
  margin: 0;
  font-size: var(--text-l);
  font-weight: 700;
}

.section-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-left: -8px;
  padding: 2px 10px 2px 6px;
  font: inherit;
  color: var(--text);
  background: transparent;
  border: 0;
  border-radius: var(--radius-m);
  cursor: pointer;
}

.section-toggle:hover {
  background: var(--hover);
}

.chev {
  color: var(--muted);
  transition: transform 120ms ease;
}

.section-toggle[aria-expanded='true'] .chev {
  transform: rotate(90deg);
}

.section-toggle:hover .chev {
  color: var(--text);
}

.count {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 400;
}

.section-head .head-chips {
  justify-content: flex-start;
}

@media (prefers-reduced-motion: reduce) {
  .chev {
    transition: none;
  }
}
</style>
