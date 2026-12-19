<script setup lang="ts">
/**
 * Die offenen Vorschläge der Agenten an einem Arbeitsstand im Editor (M15, Ticket 61; Clickdummy 06):
 * je Vorschlag `WorkContextSuggestion.vue`, darüber der zuletzt abgelehnte mit „Rückgängig“. Jeder
 * Vorschlag wird für sich entschieden; die übrigen Einträge bleiben bearbeitbar. Außer im aktiven
 * Zustand sind die Entscheidungen gesperrt. Nach einer Entscheidung geht der Fokus nach Ablehnen auf
 * „Rückgängig“, sonst zum nächsten Vorschlag, ohne weiteren zur Überschrift der Seite.
 */
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextSuggestionsStore, type SuggestionChoice } from '../../stores/work-context-suggestions'
import type { WorkContext } from '../../../../shared/work-contexts/model'
import { entryOf, type Suggestion } from '../../../../shared/work-contexts/suggestions'
import WorkContextSuggestion from './WorkContextSuggestion.vue'
import { entryLabel, focusHeading, focusIn as focusWithin, nearest } from '../../work-contexts/decisions'

const props = defineProps<{ context: WorkContext }>()

const t = useMessages()
const text = computed(() => t.value.workContextSuggestions)
const store = useWorkContextSuggestionsStore()
const root = useTemplateRef<HTMLElement>('root')

watch(
  () => props.context.id,
  (id) => void store.load(id),
  { immediate: true }
)

const suggestions = computed(() => store.contributions[props.context.id]?.suggestions ?? [])
const rejected = computed(() => (store.rejected?.context === props.context.id ? store.rejected : null))
const locked = computed(() => (props.context.state ?? 'active') !== 'active')
const focusIn = (selector: string): boolean => focusWithin(root.value, selector)

function labelOf(suggestion: Suggestion): string {
  const entry = props.context.entries.find(({ id }) => id === entryOf(suggestion.change))
  return entryLabel(props.context.entries, entry, suggestion.section, t.value.workContexts.editor)
}

/** Der nächste Prüfschritt: der Vorschlag an Stelle `at` oder der letzte davor, ohne Vorschlag die Überschrift. */
function focusNext(at: number, page: Element | null | undefined): void {
  const next = nearest(suggestions.value, at)
  if (next && focusIn(`[data-suggestion-id="${next.id}"] .choice:not(:disabled)`)) return
  focusHeading(page)
}

async function decide(suggestion: Suggestion, choice: SuggestionChoice): Promise<void> {
  const at = suggestions.value.findIndex(({ id }) => id === suggestion.id)
  const page = root.value?.closest('section.page')
  const outcome = await store.decide(props.context.id, suggestion.id, choice, labelOf(suggestion))
  if (outcome === 'failed') return
  await nextTick()
  if (outcome === 'stale' && focusIn(`[data-suggestion-id="${suggestion.id}"] .combine-open`)) return
  if (outcome === 'done' && choice === 'reject' && focusIn('.undo')) return
  focusNext(at, page)
}

async function undo(): Promise<void> {
  const suggestion = store.rejected?.suggestion
  const page = root.value?.closest('section.page')
  const outcome = await store.undo()
  if (outcome === 'failed') return
  await nextTick()
  if (outcome === 'done' && focusIn(`[data-suggestion-id="${suggestion}"] .choice`)) return
  focusNext(0, page)
}
</script>

<template>
  <section
    v-if="suggestions.length || rejected"
    ref="root"
    class="suggestions"
    :aria-labelledby="`${context.id}-suggestions`"
  >
    <h2 :id="`${context.id}-suggestions`">{{ text.heading }}</h2>
    <p v-if="rejected" class="rejected">
      <span role="status">{{ text.states.rejected }} · {{ rejected.label }}</span>
      <button type="button" class="button small undo" :disabled="locked" @click="undo">{{ text.undo }}</button>
    </p>
    <WorkContextSuggestion
      v-for="suggestion in suggestions"
      :key="suggestion.id"
      :context="context"
      :suggestion="suggestion"
      :label="labelOf(suggestion)"
      :locked="locked"
      @decide="decide(suggestion, $event)"
    />
  </section>
</template>

<style scoped>
.suggestions {
  display: grid;
  gap: 10px;
}

.suggestions h2 {
  margin: 0;
  font-size: var(--text-l);
}

.rejected {
  display: flex;
  gap: 10px;
  align-items: center;
  margin: 0;
}
</style>
