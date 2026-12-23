<script setup lang="ts">
/**
 * Der Baustein `failure` im App-Rahmen (agent-driven-interactions/56, Q89): Dienst, Versuchsdauer und Erholung als
 * Fakten, darunter die Strategie ohne Vorauswahl; bei „Wiederholen“ die zusätzlichen Versuche und die Pause als
 * Zahlenfelder (Pfeiltasten ändern sie), ebenfalls ohne Vorgabe; daneben steht der gewählte Wert als Wort, denn eine
 * ungültige Eingabe wählt nichts. Sobald der Entwurf vollständig ist, zeigt die
 * Datensicht aus 37 die gerechnete Zeitachse mit dem Ausgang jedes Versuchs als Wort und darunter das Ende des
 * Ablaufs. Nichts wartet und nichts verbindet sich mit dem Dienst; gesendet wird über die Aktionen des Rahmens.
 */
import { computed, useId } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { FAILURE_LIMITS } from '../../../../shared/interactions/quick/compose-failure'
import { FAILURE_FIELDS } from '../../../../shared/interactions/quick/failure'
import { useMessages } from '../../composables/use-i18n'
import {
  failureLeafOf,
  failureTimelineFor,
  outcomeWord,
  strategyOptions,
  timelineDataset
} from '../../interactions/failure-view'
import { useInteractionsStore } from '../../stores/interactions'
import NativeBlockData from '../sessions/NativeBlockData.vue'
import ChoiceField from './ChoiceField.vue'

/** `locked`: Eine Aktion läuft oder ein anderes Fenster zeigt die Frage. */
const props = defineProps<{ item: FrameItem; locked?: boolean }>()

const t = useMessages()
const words = computed(() => t.value.interactions.failure)
const store = useInteractionsStore()
const ids = { retries: useId(), pauseMs: useId() }
const disabled = computed(() => props.locked || props.item.state !== 'pending')
const leaf = computed(() => failureLeafOf(props.item.compose ?? []))
const strategy = computed(() => {
  const value = props.item.values?.[FAILURE_FIELDS.strategy]
  return typeof value === 'string' ? value : undefined
})
const timeline = computed(() => failureTimelineFor(props.item.compose ?? [], props.item.values ?? {}))
const dataset = computed(() => timeline.value && timelineDataset(timeline.value.attempts, words.value))
const numberOf = (id: string): number | undefined => {
  const value = props.item.values?.[id]
  return typeof value === 'number' ? value : undefined
}

/** Die Zahlenfelder: Grenzen und Raster aus `FAILURE_LIMITS`; ein Wert außerhalb wird nicht gewählt. */
const fields = computed(() => [
  { id: FAILURE_FIELDS.retries, inputId: ids.retries, label: words.value.retries, ...FAILURE_LIMITS.retries, step: 1 },
  { id: FAILURE_FIELDS.pauseMs, inputId: ids.pauseMs, label: words.value.pause, ...FAILURE_LIMITS.pauseMs }
])

function typed(field: { id: string; min: number; max: number; step: number }, event: Event): void {
  if (!(event.target instanceof HTMLInputElement) || disabled.value || event.target.value === '') return
  const value = Number(event.target.value)
  const fits = Number.isSafeInteger(value) && value >= field.min && value <= field.max && value % field.step === 0
  if (fits) void store.select(props.item, { leafId: field.id, value })
}

const pick = (value: string) => void store.select(props.item, { leafId: FAILURE_FIELDS.strategy, value })
</script>

<template>
  <div v-if="leaf" class="failure-block" data-test="block-failure">
    <dl class="facts">
      <div>
        <dt>{{ words.service }}</dt>
        <dd data-test="failure-service" dir="auto">{{ leaf.service }}</dd>
      </div>
      <div>
        <dt>{{ words.attempt }}</dt>
        <dd data-test="failure-attempt">{{ words.ms(leaf.attemptMs) }}</dd>
      </div>
      <div>
        <dt>{{ words.recovery }}</dt>
        <dd data-test="failure-recovery">{{ words.ms(leaf.recoveryMs) }}</dd>
      </div>
    </dl>
    <ChoiceField
      data-test="failure-strategy"
      :legend="words.strategy"
      :options="strategyOptions(words)"
      :value="strategy"
      :disabled="disabled"
      @pick="pick"
    />
    <div v-if="strategy === 'retry'" class="waits">
      <div v-for="field in fields" :key="field.id" class="wait">
        <label :for="field.inputId">{{ field.label }}</label>
        <input
          :id="field.inputId"
          type="number"
          inputmode="numeric"
          :data-test="`failure-${field.id}`"
          :min="field.min"
          :max="field.max"
          :step="field.step"
          :value="numberOf(field.id) ?? ''"
          :disabled="disabled"
          @input="typed(field, $event)"
        />
        <output :for="field.inputId" :class="{ quiet: numberOf(field.id) === undefined }">
          {{ numberOf(field.id) ?? t.interactions.compose.unset }}
        </output>
      </div>
    </div>
    <section v-if="dataset && timeline" class="timeline" data-test="failure-timeline" :aria-label="words.timeline">
      <NativeBlockData :block="dataset" plain />
      <p v-if="timeline.outcome" class="outcome" data-test="failure-outcome">
        {{ outcomeWord(timeline.outcome, words) }}
      </p>
    </section>
  </div>
</template>

<style scoped>
.failure-block,
.timeline {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.timeline {
  gap: 8px;
}

.facts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 24px;
  margin: 0;
}

.facts div {
  display: flex;
  gap: 8px;
  min-width: 0;
}

.facts dt {
  color: var(--muted);
}

.facts dd {
  margin: 0;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}

.waits {
  display: grid;
  gap: 12px;
}

.wait {
  display: grid;
  grid-template-columns: 7em minmax(0, 1fr);
  align-items: center;
  gap: 4px 12px;
}

.wait label {
  grid-column: 1 / -1;
}

.outcome {
  margin: 0;
}

.wait output {
  font-variant-numeric: tabular-nums;
}

.quiet {
  color: var(--muted);
}
</style>
