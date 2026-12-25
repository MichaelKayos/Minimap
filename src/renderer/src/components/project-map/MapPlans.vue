<script setup lang="ts">
// Die Pläne des gewählten Features (projektkarte/09): je Anforderung Rang, Tickets und belegte Kriterien, dann Gates
// und Wirkung. Ohne Plan mit Kennungen steht hier nichts.
import { onBeforeUnmount, ref, watch } from 'vue'
import { api } from '../../app/api'
import { useOpenFile } from '../../composables/use-open-file'
import { gateWord } from '../../project-map/plan'
import { useProjectMapStore } from '../../stores/project-map'
import MapPlanRequirement from './MapPlanRequirement.vue'
import type { FeaturePlan } from '../../../../shared/project-map'
import type { MapTexts } from '../../../../shared/i18n/de/project-map'

const props = defineProps<{ feature: string; texts: MapTexts }>()
const map = useProjectMapStore()
const openFile = useOpenFile()
const plans = ref<FeaturePlan[]>([])
const failed = ref(false)
let turn = 0

async function load() {
  const id = ++turn
  const result = await api.projectMap.plans({ feature: props.feature }).catch(() => undefined)
  if (id !== turn) return
  failed.value = !result || 'reason' in result
  plans.value = result && 'plans' in result ? result.plans : []
}
// Jeder neue Stand der Karte heißt: Dateien können sich geändert haben.
watch([() => props.feature, () => map.data], load, { immediate: true })
onBeforeUnmount(() => turn++)
</script>

<template>
  <p v-if="failed" class="word" role="status">{{ texts.plan.failed }}</p>
  <section v-for="plan in plans" :key="plan.path" class="map-plan">
    <h3>
      <button type="button" class="text-button" @click="openFile(plan.path)">{{ plan.title || plan.path }}</button>
    </h3>
    <ul>
      <MapPlanRequirement
        v-for="(row, at) in plan.requirements"
        :key="at"
        :row="row"
        :texts="texts.plan"
        @plan="openFile(plan.path)"
        @ticket="openFile"
      />
    </ul>
    <h4>{{ texts.plan.gates }}</h4>
    <p v-if="!plan.gates.length" class="word">{{ texts.plan.noGates }}</p>
    <ul v-else>
      <li v-for="gate in plan.gates" :key="gate.id" class="line" data-gate>
        <span class="name">{{ gate.id }}</span>
        <span class="word">{{ gateWord(gate, texts.plan) }}</span>
      </li>
    </ul>
    <h4>{{ texts.plan.outcome }}</h4>
    <p class="word" data-outcome>{{ gateWord(plan.outcome, texts.plan) }}</p>
  </section>
</template>

<style scoped>
h3,
h4 {
  margin: 8px 0 4px;
  font-size: var(--text-m);
  font-weight: 500;
}

h4 {
  color: var(--muted);
}

h3 .text-button {
  text-align: start;
  overflow-wrap: anywhere;
  white-space: normal;
}

ul,
p {
  margin: 0;
  padding: 0;
  list-style: none;
}

.line {
  display: flex;
  gap: 8px;
  padding: 4px 0;
}

.name {
  flex: 1;
}

.word {
  color: var(--muted);
  font-size: var(--text-m);
}
</style>
