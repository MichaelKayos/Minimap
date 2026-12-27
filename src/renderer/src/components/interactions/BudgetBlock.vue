<script setup lang="ts">
/**
 * Der Baustein `budget` im App-Rahmen (agent-driven-interactions/43, Q89): Tagesplanung. Oben die verfügbare Zeit
 * als Zahlenfeld (Pfeiltasten ändern sie), vorbelegt mit dem Budget des Agenten; ein geänderter Wert steht als
 * Wort neben dem des Agenten. Darunter die Aufgaben (`PlanField`). Alles ist nur lokale Auswahl je Blatt; gesendet
 * wird über die Aktionen des Rahmens, erst wenn mindestens eine Aufgabe gewählt ist und alles in die Zeit passt.
 */
import { computed, useId } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { BUDGET_FIELDS } from '../../../../shared/interactions/quick/budget'
import { PLAN_MINUTES } from '../../../../shared/interactions/quick/compose-plan'
import { leafOf } from '../../../../shared/interactions/quick/compose-tree'
import { useMessages } from '../../composables/use-i18n'
import { planTimeOf } from '../../interactions/plan-view'
import { useInteractionsStore } from '../../stores/interactions'
import PlanField from './PlanField.vue'

/** `locked`: Eine Aktion läuft oder ein anderes Fenster zeigt die Frage. */
const props = defineProps<{ item: FrameItem; locked?: boolean }>()

const t = useMessages()
const words = computed(() => t.value.interactions.plan)
const store = useInteractionsStore()
const id = useId()
const disabled = computed(() => props.locked || props.item.state !== 'pending')
const plan = computed(() => {
  const leaf = leafOf(props.item.compose ?? [], BUDGET_FIELDS.tasks)
  return leaf?.kind === 'plan' ? leaf : undefined
})
const time = computed(() => (plan.value ? planTimeOf(plan.value, props.item.values) : undefined))
const changed = computed(() => time.value && time.value.limit !== time.value.original)

function typed(event: Event): void {
  if (!(event.target instanceof HTMLInputElement) || disabled.value) return
  const value = Number(event.target.value)
  if (!Number.isSafeInteger(value) || value < PLAN_MINUTES.min || value > PLAN_MINUTES.max) return
  void store.select(props.item, { leafId: BUDGET_FIELDS.minutes, value })
}

const pick = (order: string[]) => void store.select(props.item, { leafId: BUDGET_FIELDS.tasks, value: order })
</script>

<template>
  <div v-if="plan && time" class="budget-block" data-test="block-budget">
    <div class="minutes">
      <label :for="id">{{ words.time }}</label>
      <input
        :id="id"
        type="number"
        inputmode="numeric"
        data-test="budget-minutes"
        :min="PLAN_MINUTES.min"
        :max="PLAN_MINUTES.max"
        step="1"
        :value="time.limit"
        :disabled="disabled"
        @input="typed"
      />
      <output :for="id" :class="{ quiet: !changed }">
        {{
          changed && time.limit !== undefined && time.original !== undefined
            ? words.changed(time.limit, time.original)
            : words.minutes(time.limit ?? 0)
        }}
      </output>
    </div>
    <PlanField :leaf="plan" :values="item.values" :label="words.tasks" :disabled="disabled" @pick="pick" />
  </div>
</template>

<style scoped>
.budget-block {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.minutes {
  display: grid;
  grid-template-columns: 7em minmax(0, 1fr);
  align-items: center;
  gap: 4px 12px;
}

.minutes label {
  grid-column: 1 / -1;
}

output {
  font-variant-numeric: tabular-nums;
}

.quiet {
  color: var(--muted);
}
</style>
