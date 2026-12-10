<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../frame/AppIcon.vue'
import type { SetupGroups } from '../../setup/plan-groups'
import SetupPlanGroup from './SetupPlanGroup.vue'
import SetupPlanList from './SetupPlanList.vue'

/**
 * Der Plan in „Projekt einrichten“: was geschieht, nach Zweck in Gruppen; was
 * schon da ist und bleibt, eingeklappt darunter. Blass, solange er nicht zum
 * Feld passt.
 */
const props = defineProps<{ groups: SetupGroups; stale: boolean }>()
const t = useMessages()

const unchangedRows = computed(() => props.groups.unchanged.map((item) => ({ kind: 'item' as const, item })))
</script>

<template>
  <div class="plan-groups" :class="{ stale }">
    <SetupPlanGroup v-for="group in groups.changing" :key="group.id" :group="group" />
    <details v-if="groups.unchanged.length" class="unchanged">
      <summary>
        <AppIcon name="right" class="disclosure" />{{ t.setup.dialog.unchanged(groups.unchanged.length) }}
      </summary>
      <SetupPlanList :rows="unchangedRows" />
    </details>
  </div>
</template>

<style scoped>
/* Die Liste: eine eingelassene Fläche, die Gruppen durch Linien getrennt, nicht als Karten. */
.plan-groups {
  display: flex;
  flex-direction: column;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  transition: opacity 120ms ease-out;
}

.plan-groups.stale {
  opacity: 0.5;
}

.unchanged {
  padding: 10px 14px;
  border-top: 1px solid var(--line);
}

.unchanged summary {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: -4px;
  color: var(--muted);
  font-size: var(--text-m);
  cursor: pointer;
  border-radius: var(--radius-s);
  list-style: none;
}

.unchanged summary::-webkit-details-marker {
  display: none;
}

.unchanged .disclosure {
  width: 14px;
  height: 14px;
  transition: transform 120ms ease-out;
}

.unchanged[open] .disclosure {
  transform: rotate(90deg);
}

.unchanged summary:hover {
  color: var(--text);
}

.unchanged .plan {
  margin-top: 8px;
}

@media (prefers-reduced-motion: reduce) {
  .plan-groups,
  .unchanged .disclosure {
    transition: none;
  }
}
</style>
