<script setup lang="ts">
/**
 * Die geführte Ansicht der Fragerunde (agent-driven-interactions/15): oben der Stand als Wort (ohne Prozent, ohne
 * Gesamtzahl, solange Folgefragen offen sind) und die Leiste der aktiven Fragen mit Statuswort, dann die gezeigte
 * Frage oder Gruppe, unten Zurück, Überspringen und Weiter. Weiter ohne Antwort auf eine Pflichtfrage bleibt hier
 * und nennt das als Wort; ein Wechsel setzt den Fokus auf die neue Überschrift.
 */
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import type { GrillingOp } from '../../../../shared/interactions/quick/grilling-round'
import { stepOf } from '../../../../shared/interactions/quick/grilling-steps'
import { useMessages } from '../../composables/use-i18n'
import { entryIn, previousUnit, stepName, type RoundView } from '../../interactions/grilling-view'
import GrillingQuestion from './GrillingQuestion.vue'

const props = defineProps<{
  view: RoundView
  current: readonly string[]
  recipient: string
  disabled?: boolean
  research: (stepId: string) => Promise<boolean>
}>()
const emit = defineEmits<{ op: [op: GrillingOp] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.grilling)
const top = useTemplateRef<HTMLElement>('top')
const missing = ref(false)

const first = computed(() => props.current[0] ?? '')
const round = computed(() => props.view.round)
const last = computed(() => round.value.units.at(-1)?.[0] === first.value)
const previous = computed(() => previousUnit(round.value))
const progress = computed(() => words.value.progress(round.value.progress.done, round.value.progress.total))

/** Eine Pflichtfrage der Einheit ohne Antwort; dann geht „Weiter“ nicht. */
const unanswered = computed(() =>
  props.current.some((id) => {
    const entry = entryIn(props.view, id)
    return stepOf(props.view.frame, id)?.optional !== true && entry.option === undefined && entry.text === undefined
  })
)

const unitName = (unit: readonly string[]) => unit.map((id) => stepName(stepOf(props.view.frame, id), id)).join(' · ')
/** Der Stand einer Einheit: bestätigt, wenn alle es sind, sonst der Stand ihrer ersten offenen Frage. */
const unitState = (unit: readonly string[]) => {
  const open = unit.find((id) => round.value.states[id] !== 'confirmed')
  return words.value.states[open === undefined ? 'confirmed' : (round.value.states[open] ?? 'open')]
}

watch(first, async () => {
  missing.value = false
  await nextTick()
  top.value?.focus()
})

function next(): void {
  missing.value = unanswered.value
  if (!missing.value) emit('op', { op: 'next', stepId: first.value })
}
</script>

<template>
  <section class="guide" :aria-label="words.round">
    <div class="head">
      <p class="progress" data-test="grilling-progress">{{ words.round }} · {{ progress }}</p>
      <button type="button" class="button quiet" data-test="grilling-overview" @click="emit('op', { op: 'overview' })">
        {{ words.overview }}
      </button>
    </div>
    <nav class="strip" :aria-label="words.steps">
      <button
        v-for="(unit, index) in round.units"
        :key="unit[0]"
        type="button"
        class="button quiet unit"
        :class="{ shown: unit[0] === first }"
        :aria-current="unit[0] === first ? 'step' : undefined"
        :data-test="`grilling-unit-${unit[0]}`"
        @click="emit('op', { op: 'show', stepId: unit[0] ?? '' })"
      >
        <span dir="auto">{{ words.stepButton(index + 1, unitName(unit)) }}</span>
        <span class="state">{{ unitState(unit) }}</span>
      </button>
    </nav>
    <div ref="top" class="questions" tabindex="-1">
      <GrillingQuestion
        v-for="id in current"
        :key="id"
        :view="view"
        :step-id="id"
        :recipient="recipient"
        :disabled="disabled"
        :research="research"
        @op="(op) => emit('op', op)"
      />
    </div>
    <p v-if="missing && unanswered" class="missing" role="alert" data-test="grilling-missing">{{ words.missing }}</p>
    <div class="nav">
      <button
        v-if="previous"
        type="button"
        class="button quiet"
        :disabled="disabled"
        data-test="grilling-back"
        @click="emit('op', { op: 'show', stepId: previous[0] ?? '' })"
      >
        {{ words.back }}
      </button>
      <span class="push" />
      <button
        type="button"
        class="button quiet"
        :disabled="disabled"
        data-test="grilling-skip"
        @click="emit('op', { op: 'skip', stepId: first })"
      >
        {{ words.skip }}
      </button>
      <button type="button" class="button" :disabled="disabled" data-test="grilling-next" @click="next">
        {{ last ? words.review : words.next }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.guide {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.head,
.nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.head {
  justify-content: space-between;
}

.progress,
.missing {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.missing {
  color: var(--red);
}

.strip {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.unit {
  display: inline-flex;
  gap: 6px;
  max-width: 100%;
  overflow-wrap: anywhere;
}

.unit.shown {
  border-color: var(--line-accent);
  background: var(--selected);
}

.state {
  color: var(--muted);
  font-size: var(--text-s);
}

.questions {
  display: grid;
  gap: 16px;
  min-width: 0;
  outline: none;
}

.push {
  flex: 1;
}
</style>
