<script setup lang="ts">
/**
 * „Nur ich“ oder „Team“ im Kopf einer Kostenseite (kosten/09), wie die Wahl des Zeitraums. Es gibt sie nur mit
 * Momentaufnahmen anderer Rechner; die Wahl gilt für alle Kostenseiten.
 */
import { useMessages } from '../../composables/use-i18n'
import { COST_PEOPLE, peopleChoice, type CostPeople } from '../../costs/team'

const people = defineModel<CostPeople>({ required: true })
const t = useMessages()
</script>

<template>
  <div class="segmented cost-people" role="group" :aria-label="t.costs.people.label" data-cost-people>
    <button
      v-for="choice in COST_PEOPLE"
      :key="choice"
      type="button"
      :aria-pressed="choice === people"
      @click="people = choice"
    >
      {{ peopleChoice(choice) }}
    </button>
  </div>
</template>

<style scoped>
.cost-people button {
  min-height: 28px;
  padding: 0 10px;
}
</style>
