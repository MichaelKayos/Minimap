<script setup lang="ts">
/**
 * „Ausgewählte“ Features im Abschnitt Autopilot der Einstellungen (always-on-agents/08, Q3; app-rahmen/89): mit
 * Suche, nach Epic gruppiert. Ein Epic lässt sich als Ganzes wählen; wählt man
 * darin ein Feature ab, wird das Epic zur Auswahl seiner übrigen Features.
 * Daneben „n ausgewählt · m in Ready“. Logik: `autopilot-settings.ts`.
 */
import { computed, ref } from 'vue'
import { isFeaturePicked, type AutopilotScope } from '../../../../shared/autopilot/config'
import type { Feature, WorkflowEpic } from '../../../../shared/workflow/model'
import { isEpicPicked, pickEpic, pickFeature, pickGroups, pickedCount } from '../../autopilot/autopilot-settings'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{
  scope: AutopilotScope
  features: readonly Feature[]
  epics: readonly WorkflowEpic[]
  /** Was der Entwurf aus der Auslöserspalte holen würde: „· 3 in Ready“; ohne Spalte nichts. */
  waiting?: { count: number; column: string } | undefined
}>()
const emit = defineEmits<{ change: [scope: AutopilotScope] }>()
const t = useMessages()

const search = ref('')
const groups = computed(() => pickGroups(props.features, props.epics, search.value))
const count = computed(() => pickedCount(props.scope, props.features))
const epicOf = (id: string): string => props.features.find((one) => one.id === id)?.epic ?? ''
const checkedOf = (event: Event): boolean => (event.target as HTMLInputElement).checked

const toggleEpic = (epic: string, event: Event): void =>
  emit('change', pickEpic(props.scope, epic, checkedOf(event), props.features))
const toggleFeature = (id: string, event: Event): void =>
  emit('change', pickFeature(props.scope, id, checkedOf(event), props.features))
</script>

<template>
  <div class="feature-pick">
    <div class="pick-head">
      <input
        v-model="search"
        type="text"
        class="pick-search"
        autocomplete="off"
        spellcheck="false"
        :placeholder="t.autopilot.settings.search"
        :aria-label="t.autopilot.settings.search"
      />
      <span class="pick-count"
        >{{ t.autopilot.settings.pickedCount(count)
        }}<template v-if="waiting"> · {{ t.autopilot.inColumn(waiting.count, waiting.column) }}</template></span
      >
    </div>
    <div class="pick-list">
      <template v-for="group in groups" :key="group.epic?.id ?? ''">
        <template v-if="group.epic">
          <div class="pick-group">{{ t.autopilot.settings.epic }}</div>
          <label class="epic"
            ><input
              type="checkbox"
              :checked="isEpicPicked(scope, group.epic.id)"
              @change="toggleEpic(group.epic.id, $event)"
            />
            {{ group.epic.title }}</label
          >
        </template>
        <div v-else class="pick-group">{{ t.autopilot.settings.noEpic }}</div>
        <label v-for="one in group.features" :key="one.id" :class="{ 'in-epic': group.epic }"
          ><input
            type="checkbox"
            :checked="isFeaturePicked(scope, { id: one.id, epic: epicOf(one.id) })"
            @change="toggleFeature(one.id, $event)"
          />
          {{ one.title }}</label
        >
      </template>
      <p v-if="!groups.length" class="empty">{{ t.autopilot.settings.noMatch }}</p>
    </div>
  </div>
</template>

<style scoped>
/* Unter der Zeile „Features“, so breit wie die Zeilen. */
.feature-pick {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
}

.pick-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.pick-head input {
  flex: 1;
}

.pick-count {
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

/* Höhen wie im Clickdummy: mit Polster und Rahmen. */
.pick-list {
  box-sizing: border-box;
  max-height: 220px;
  overflow-y: auto;
  padding: 4px;
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}

.pick-group {
  padding: 6px 6px 2px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.pick-list label {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 30px;
  padding: 0 8px;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.pick-list label:hover {
  background: var(--hover);
}

.pick-list label.epic {
  font-weight: 600;
}

.pick-list label.in-epic {
  padding-left: 30px;
}

.pick-list .empty {
  margin: 0;
  padding: 6px;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
