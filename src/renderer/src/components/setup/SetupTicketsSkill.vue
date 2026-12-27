<script setup lang="ts">
import { computed } from 'vue'
import type { SetupPlanItem } from '../../../../shared/setup/model'
import { useMessages } from '../../composables/use-i18n'
import { skillRows, skillState } from '../../setup/plan-groups'
import SetupPlanList from './SetupPlanList.vue'

/**
 * Der Haken für den Standard-Skill `minimap-tickets` in „Projekt einrichten …“ (setup-onboarding/07):
 * eine vierte Gruppe im Muster des Plans, nicht vorbelegt; der Haken im Kopf, mit Haken die Zahl
 * und darunter die Ordner, die entstehen oder schon da sind, je mit dem Agenten, der sie liest.
 */
const props = defineProps<{ checked: boolean; items: SetupPlanItem[]; disabled: boolean }>()
const emit = defineEmits<{ choose: [checked: boolean] }>()
const t = useMessages()

const rows = computed(() => skillRows(props.items))
const count = computed(() => {
  const state = skillState(props.checked, props.items)
  if (state.kind === 'new') return t.value.setup.dialog.groupCount(state.created, 0)
  return state.kind === 'present' ? t.value.setup.dialog.skillPresent : ''
})
</script>

<template>
  <section class="tickets-skill group">
    <header class="group-heading">
      <label class="toggle check-toggle">
        <input
          type="checkbox"
          :checked="checked"
          :disabled="disabled"
          @change="emit('choose', ($event.target as HTMLInputElement).checked)"
        />
        {{ t.setup.dialog.ticketsSkill }}
      </label>
      <span v-if="count" class="group-count">{{ count }}</span>
    </header>
    <SetupPlanList v-if="checked" :rows="rows" />
  </section>
</template>

<style scoped>
/* Wie eine Gruppe des Plans: eingelassene Fläche, Kopf mit Zahl rechts, Zeilen eingerückt. */
.tickets-skill {
  /* Hält die verborgenen Zustandstexte der Ordnerzeilen (absolut gesetzt) im Dialog. */
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.group-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.check-toggle {
  color: var(--text);
  font-size: var(--text-base);
  font-weight: 650;
}

.group-count {
  flex-shrink: 0;
  color: var(--muted);
  font-size: var(--text-m);
  font-variant-numeric: tabular-nums;
}
</style>
