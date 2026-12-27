<script setup lang="ts" generic="T extends string | number">
/**
 * Eine Wahl aus wenigen Knöpfen im Kopf einer Kostenseite: der Zeitraum (kosten/06, 07) und „Nur ich“ oder
 * „Team“ (kosten/09). Die Knöpfe bleiben beim Wechsel dieselben, darum bleibt der Fokus auf dem gedrückten.
 */
const value = defineModel<T>({ required: true })
defineProps<{
  choices: readonly T[]
  /** Das Wort eines Knopfs. */
  choiceLabel: (choice: T) => string
  /** Der Name der Gruppe. */
  label: string
}>()
</script>

<template>
  <div class="segmented cost-segmented" role="group" :aria-label="label">
    <button
      v-for="choice in choices"
      :key="choice"
      type="button"
      :aria-pressed="choice === value"
      @click="value = choice"
    >
      {{ choiceLabel(choice) }}
    </button>
  </div>
</template>

<style scoped>
.cost-segmented button {
  min-height: 28px;
  padding: 0 10px;
}
</style>
