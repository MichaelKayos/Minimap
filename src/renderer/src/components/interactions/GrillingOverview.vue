<script setup lang="ts">
/**
 * Die Übersicht der Fragerunde (agent-driven-interactions/15, fuehrung.md „Grilling“): offene und bestätigte
 * Fragen getrennt, je mit Antwort, Folge, Kommentar und Statuswort; „Prüfen“ und „Ändern“ öffnen die Frage in der
 * geführten Ansicht auf demselben Entwurf. Die Sammelwahl übernimmt nur die Empfehlungen der sichtbaren Fragen;
 * ersetzt sie abweichende Antworten, nennt sie deren Zahl und wartet auf „Ersetzen“. Ist die Runde vollständig,
 * steht darunter die Zusammenfassung dessen, was „Senden“ übermittelt (Ticket 16).
 */
import { computed, ref } from 'vue'
import { replacedByRecommended, type GrillingOp } from '../../../../shared/interactions/quick/grilling-round'
import { stepOf } from '../../../../shared/interactions/quick/grilling-steps'
import { useMessages } from '../../composables/use-i18n'
import { answerWordOf, consequenceOf, entryIn, stepName, type RoundView } from '../../interactions/grilling-view'
import GrillingBulk from './GrillingBulk.vue'
import GrillingSummary from './GrillingSummary.vue'

const props = defineProps<{ view: RoundView; disabled?: boolean }>()
const emit = defineEmits<{ op: [op: GrillingOp] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.grilling)
const round = computed(() => props.view.round)
const progress = computed(() => words.value.progress(round.value.progress.done, round.value.progress.total))
/** Welche Antworten die Sammelwahl ersetzen würde; solange die Rückfrage steht, sind es diese. */
const replacing = ref<string[]>()
const recommendable = computed(() =>
  round.value.active.some((id) => stepOf(props.view.frame, id)?.recommendedId !== undefined)
)

const sections = computed(() => [
  { key: 'open', title: words.value.open, ids: round.value.open },
  { key: 'confirmed', title: words.value.confirmed, ids: round.value.confirmed }
])

/** Antwort, Folge und Kommentar einer Zeile, nur die vorhandenen, in dieser Reihenfolge. */
function detailsOf(answer: string | undefined, consequence: string | undefined, comment: string | undefined) {
  const details = [
    { key: 'answer', class: 'answer', text: answer },
    { key: 'consequence', class: 'muted', text: consequence },
    { key: 'comment', class: 'muted', text: comment ? words.value.commentValue(comment) : undefined }
  ]
  return details.filter((detail) => detail.text)
}

function rowOf(id: string) {
  const step = stepOf(props.view.frame, id)
  const entry = entryIn(props.view, id)
  const state = round.value.states[id] ?? 'open'
  const cause = round.value.stale[id]
  return {
    name: stepName(step, id),
    state: cause ? `${words.value.states[state]} · ${words.value.stale[cause]}` : words.value.states[state],
    details: detailsOf(answerWordOf(step, entry, t.value.interactions), consequenceOf(step, entry), entry.comment),
    action: state === 'confirmed' ? words.value.edit : words.value.check
  }
}

/** Die Zusammenfassung steht erst, wenn die Runde vollständig ist und Antworten hat. */
const summarized = computed(() => round.value.complete && round.value.answers.length > 0)

function takeRecommended(): void {
  const replaced = replacedByRecommended(props.view.frame, props.view.draft)
  if (replaced.length > 0 && replacing.value === undefined) {
    replacing.value = replaced
    return
  }
  replacing.value = undefined
  emit('op', { op: 'recommended' })
}
</script>

<template>
  <section class="overview" :aria-label="words.overview" data-test="grilling-overview-list">
    <p class="progress" data-test="grilling-progress">{{ words.overview }} · {{ progress }}</p>
    <section
      v-for="section in sections"
      :key="section.key"
      class="section"
      :aria-label="section.title"
      :data-test="`grilling-${section.key}`"
    >
      <h3 class="title">{{ section.title }} · {{ section.ids.length }}</h3>
      <p v-if="section.ids.length === 0" class="muted">{{ words.none }}</p>
      <ul v-else class="rows">
        <li v-for="id in section.ids" :key="id" class="row" :data-test="`grilling-row-${id}`">
          <div class="text">
            <span class="name" dir="auto">{{ rowOf(id).name }}</span>
            <span class="state">{{ rowOf(id).state }}</span>
            <span v-for="detail in rowOf(id).details" :key="detail.key" :class="detail.class" dir="auto">{{
              detail.text
            }}</span>
          </div>
          <button
            type="button"
            class="button quiet"
            :disabled="disabled"
            :data-test="`grilling-show-${id}`"
            @click="emit('op', { op: 'show', stepId: id })"
          >
            {{ rowOf(id).action }}
          </button>
        </li>
      </ul>
    </section>
    <GrillingSummary v-if="summarized" :frame="view.frame" :answers="round.answers" />
    <GrillingBulk
      v-if="recommendable"
      :replacing="replacing?.length"
      :disabled="disabled"
      @cancel="replacing = undefined"
      @take="takeRecommended"
    />
  </section>
</template>

<style scoped>
.overview,
.section {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.progress,
.muted,
.state {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.title {
  margin: 0;
  font-size: var(--text-m, inherit);
}

.rows {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.name {
  font-weight: 600;
}
</style>
