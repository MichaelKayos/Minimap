<script setup lang="ts">
/**
 * Eine Frage der Fragerunde (agent-driven-interactions/15): sucht den Schritt in der Runde; ohne ihn steht nichts da.
 * Frage, Optionen, eigene Antwort, Kommentar und Rückfrage zeigt `GrillingQuestionStep`.
 */
import { computed } from 'vue'
import type { GrillingOp } from '../../../../shared/interactions/quick/grilling-round'
import { stepOf } from '../../../../shared/interactions/quick/grilling-steps'
import type { RoundView } from '../../interactions/grilling-view'
import GrillingQuestionStep from './GrillingQuestionStep.vue'

const props = defineProps<{
  view: RoundView
  stepId: string
  recipient: string
  disabled?: boolean
  research: (stepId: string) => Promise<boolean>
}>()
const emit = defineEmits<{ op: [op: GrillingOp] }>()

const step = computed(() => stepOf(props.view.frame, props.stepId))
</script>

<template>
  <GrillingQuestionStep
    v-if="step"
    :view="view"
    :step="step"
    :step-id="stepId"
    :recipient="recipient"
    :disabled="disabled"
    :research="research"
    @op="(op) => emit('op', op)"
  />
</template>
