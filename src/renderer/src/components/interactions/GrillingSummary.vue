<script setup lang="ts">
/**
 * Die Zusammenfassung einer Fragerunde (agent-driven-interactions/16, leselast.md Punkt 6): Annahmen, Abweichungen,
 * Entschiedenes und offene Punkte getrennt, je mit Zahl; nur Antworten auf dem aktiven Pfad. Vor dem Senden aus dem
 * Entwurf, danach aus der gesendeten Antwort.
 */
import { computed } from 'vue'
import type { GrillingAnswer } from '../../../../shared/interactions/quick/grilling-round'
import type { GrillingFrame } from '../../../../shared/interactions/quick/grilling-steps'
import { useMessages } from '../../composables/use-i18n'
import { summarySectionsOf } from '../../interactions/adoption-view'

const props = defineProps<{ frame: GrillingFrame; answers: readonly GrillingAnswer[] }>()

const t = useMessages()
const sections = computed(() => summarySectionsOf(props.frame, props.answers, t.value.interactions))
</script>

<template>
  <section class="summary" :aria-label="t.interactions.adoption.summary" data-test="grilling-summary">
    <h3 class="title">{{ t.interactions.adoption.summary }}</h3>
    <section
      v-for="section in sections"
      :key="section.group"
      class="group"
      :aria-label="section.title"
      :data-test="`grilling-summary-${section.group}`"
    >
      <h4 class="group-title">{{ section.title }} · {{ section.rows.length }}</h4>
      <ul class="rows">
        <li v-for="row in section.rows" :key="row.stepId" class="row">
          <span class="name" dir="auto">{{ row.name }}</span>
          <span v-if="row.answer" dir="auto">{{ row.answer }}</span>
          <span v-if="row.recommended" class="muted" dir="auto">{{ row.recommended }}</span>
          <span v-if="row.comment" class="muted" dir="auto">{{ row.comment }}</span>
        </li>
      </ul>
    </section>
  </section>
</template>

<style scoped>
.summary,
.group {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.title,
.group-title {
  margin: 0;
  font-size: var(--text-m, inherit);
}

.group-title {
  color: var(--muted);
  font-size: var(--text-s);
}

.rows {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.row {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 8px;
  overflow-wrap: anywhere;
}

.name {
  font-weight: 600;
}

.muted {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
