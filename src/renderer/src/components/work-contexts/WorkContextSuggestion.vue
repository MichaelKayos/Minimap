<script setup lang="ts">
/**
 * Ein Vorschlag eines Agenten im Editor (M15, Ticket 61; Clickdummy 06): aktuelle Fassung und
 * Vorschlag mit Herkunft gleich gewichtet nebeneinander, im schmalen Feld untereinander. „Ablehnen“
 * lässt den Inhalt, wie er ist; „Annehmen“ übernimmt nach erneuter Prüfung im Hauptprozess;
 * „Kombinieren“ öffnet den vorgeschlagenen Text als Entwurf auf der heutigen Fassung. Hat sich der
 * Eintrag seit dem Vorschlag geändert, bleibt nur Ablehnen oder Kombinieren.
 */
import { computed, nextTick, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextSuggestionsStore, type SuggestionChoice } from '../../stores/work-context-suggestions'
import { formatWhen } from '../../util/format'
import { ENTRY_LIMITS } from '../../../../shared/work-contexts/entries'
import type { WorkContext } from '../../../../shared/work-contexts/model'
import type { Suggestion } from '../../../../shared/work-contexts/suggestions'
import WorkContextCombineActions from './WorkContextCombineActions.vue'
import WorkContextDecisionCard from './WorkContextDecisionCard.vue'

const props = defineProps<{ context: WorkContext; suggestion: Suggestion; label: string; locked: boolean }>()
const emit = defineEmits<{ decide: [choice: SuggestionChoice] }>()

const t = useMessages()
const text = computed(() => t.value.workContextSuggestions)
const store = useWorkContextSuggestionsStore()
const card = useTemplateRef<{ $el: HTMLElement }>('card')
const root = computed(() => card.value?.$el)

const stale = computed(() => store.stale.includes(props.suggestion.id))
const pending = computed(() => store.pending.includes(props.suggestion.id))
const draft = computed(() => store.combining[props.suggestion.id])
const refusal = computed(() => store.refused[props.suggestion.id])
const state = computed(() => {
  if (refusal.value) return text.value.refused[refusal.value] ?? t.value.workContexts.problems.denied
  if (stale.value) return text.value.states.changed
  return pending.value ? text.value.states.deciding : text.value.states.open
})
const change = computed(() => props.suggestion.change)
const current = computed(() => {
  if (change.value.kind === 'add') return text.value.empty
  const id = change.value.id
  return props.context.entries.find((entry) => entry.id === id)?.text || text.value.empty
})
const proposed = computed(() => {
  const value = change.value
  if (value.kind === 'remove') return text.value.removed
  return (value.kind === 'add' ? value.entry.text : value.text) || text.value.empty
})
const origin = computed(() =>
  [
    text.value.label(props.suggestion.author),
    formatWhen(props.suggestion.created),
    props.suggestion.sourceSession
  ].join(' · ')
)
const headingId = computed(() => `suggestion-${props.suggestion.id}`)

const focusIn = (selector: string) => root.value?.querySelector<HTMLElement>(selector)?.focus()
async function combine(): Promise<void> {
  const value = change.value
  store.startCombine(
    props.suggestion.id,
    value.kind === 'add' ? value.entry.text : value.kind === 'edit' ? value.text : ''
  )
  await nextTick()
  focusIn('.combined')
}
async function cancel(): Promise<void> {
  store.endCombine(props.suggestion.id)
  await nextTick()
  focusIn('.combine-open')
}
const valueOf = (event: Event): string => (event.target as HTMLTextAreaElement).value
</script>

<template>
  <WorkContextDecisionCard
    ref="card"
    class="suggestion"
    :heading-id="headingId"
    :label="label"
    :state="state"
    :changed="stale"
    :data-suggestion-id="suggestion.id"
  >
    <p class="origin">{{ text.kinds[change.kind] }} · {{ origin }}</p>
    <div class="versions">
      <section class="version">
        <span class="caption">{{ text.current }}</span>
        <p class="copy">{{ current }}</p>
      </section>
      <section class="version">
        <span class="caption">{{ suggestion.author }}</span>
        <p class="copy">{{ proposed }}</p>
      </section>
    </div>
    <div v-if="draft !== undefined" class="combine">
      <textarea
        class="combined"
        :value="draft"
        rows="5"
        :maxlength="ENTRY_LIMITS.text"
        :aria-label="text.combination"
        @input="store.setCombine(suggestion.id, valueOf($event))"
      />
      <WorkContextCombineActions
        :apply-text="text.applyCombination"
        :cancel-text="text.cancel"
        :disabled="locked || pending"
        @apply="emit('decide', 'combined')"
        @cancel="cancel"
      />
    </div>
    <div class="actions" role="group" :aria-label="text.decisions(label)">
      <button type="button" class="button choice" :disabled="locked || pending" @click="emit('decide', 'reject')">
        {{ text.reject }}
      </button>
      <button
        v-if="draft === undefined && change.kind !== 'remove'"
        type="button"
        class="button combine-open"
        :disabled="locked || pending"
        @click="combine"
      >
        {{ text.combine }}
      </button>
      <button
        type="button"
        class="button choice accept"
        :disabled="locked || pending || stale"
        @click="emit('decide', 'accept')"
      >
        {{ text.accept }}
      </button>
    </div>
  </WorkContextDecisionCard>
</template>

<style scoped>
.caption,
.origin {
  color: var(--muted);
  font-size: var(--text-s);
}

.origin {
  margin: 0;
}

.copy {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

/* Beide Fassungen gleich breit und gleich gewichtet. */
.versions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.version {
  display: grid;
  align-content: start;
  gap: 4px;
  padding: 8px;
  border: 1px solid var(--line);
  border-radius: 6px;
}

.combine {
  display: grid;
  gap: 6px;
}

.combine textarea {
  resize: vertical;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* Im schmalen Feld stehen die Fassungen untereinander. */
@container (max-width: 520px) {
  .versions {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
