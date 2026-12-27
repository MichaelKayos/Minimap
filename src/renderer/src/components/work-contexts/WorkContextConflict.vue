<script setup lang="ts">
/**
 * Ein Konflikt im Editor eines Arbeitsstands (M15, Ticket 55; Clickdummy 06, D43): Basis, beide
 * Fassungen mit Herkunft gleich gewichtet nebeneinander, im schmalen Feld untereinander (Container
 * Query auf `.conflict`). Jede Fassung ist direkt wählbar; „Kombinieren“ öffnet beide Texte als
 * Entwurf, Abbrechen lässt beide Fassungen stehen. Ändert eine dritte Änderung die behaltene
 * Fassung, sperrt der Konflikt die Wahl, bis neu verglichen ist; der Fokus bleibt im Konflikt.
 */
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextConflictsStore } from '../../stores/work-context-conflicts'
import { formatWhen } from '../../util/format'
import { combinedDraft, compare, type Choice, type Conflict } from '../../work-contexts/conflicts'
import { ENTRY_LIMITS } from '../../../../shared/work-contexts/entries'
import { WORK_CONTEXT_LIMITS, type WorkContext } from '../../../../shared/work-contexts/model'
import WorkContextCombineActions from './WorkContextCombineActions.vue'
import WorkContextDecisionCard from './WorkContextDecisionCard.vue'

const props = defineProps<{ context: WorkContext; conflict: Conflict; label: string }>()
const emit = defineEmits<{ decide: [choice: Choice] }>()

const t = useMessages()
const text = computed(() => t.value.workContextConflicts)
const store = useWorkContextConflictsStore()
const card = useTemplateRef<{ $el: HTMLElement }>('card')
const root = computed(() => card.value?.$el)

const comparison = computed(() => {
  const sources = store.sources[props.context.id]
  return compare(props.context, props.conflict, {
    history: sources?.history ?? [],
    base: sources?.bases[props.conflict.base]
  })
})
const stale = computed(() => store.isStale(props.conflict))
const pending = computed(() => store.pending.includes(props.conflict.id))
const draft = computed(() => store.combining[props.conflict.id])
const state = computed(() => {
  if (stale.value) return text.value.states.changed
  return pending.value ? text.value.states.deciding : text.value.states.open
})
const headingId = computed(() => `conflict-${props.conflict.id}`)
const isTitle = computed(() => props.conflict.entryId === null)

type Version = (typeof comparison.value.versions)[number]
/** Eigene und andere Fassung, wenn genau eine eigene ist; sonst aktuelle und abweichende. */
function caption(version: Version): string {
  const [first, second] = comparison.value.versions
  if (first.own !== second.own) return version.own ? text.value.own : text.value.other
  return version.side === 'kept' ? text.value.current : text.value.differing
}
function origin(version: Version): string {
  const provenance = version.provenance
  if (!provenance) return text.value.loading
  const who = provenance.author ?? (version.own ? text.value.you : text.value.origins[provenance.origin])
  return [who, formatWhen(provenance.created), provenance.sourceSession].filter(Boolean).join(' · ')
}
function shown(value: string | null | undefined): string {
  if (value === undefined) return text.value.loading
  if (value === null) return text.value.deleted
  return value === '' ? text.value.empty : value
}

const focusIn = (selector: string) => root.value?.querySelector<HTMLElement>(selector)?.focus()

async function combine(): Promise<void> {
  store.startCombine(props.conflict.id, combinedDraft(comparison.value))
  await nextTick()
  focusIn('.combined')
}
async function cancel(): Promise<void> {
  store.endCombine(props.conflict.id)
  await nextTick()
  focusIn('.combine-open')
}
async function recompare(): Promise<void> {
  store.recompare(props.context, props.conflict)
  await nextTick()
  focusIn('.choice')
}
// Die Wahl wird gesperrt: Lag der Fokus im Konflikt, geht er auf „Neu vergleichen“, nicht verloren.
watch(
  stale,
  async (now) => {
    const inside = !!root.value?.contains(document.activeElement)
    if (!now || !inside) return
    await nextTick()
    focusIn('.recompare')
  },
  { flush: 'pre' }
)
const valueOf = (event: Event): string => (event.target as HTMLInputElement | HTMLTextAreaElement).value
</script>

<template>
  <WorkContextDecisionCard
    ref="card"
    class="conflict"
    :heading-id="headingId"
    :label="label"
    :state="state"
    :changed="stale"
    :data-conflict-id="conflict.id"
  >
    <p class="base">
      <span class="caption">{{ text.base }}</span>
      <span class="copy">{{ shown(comparison.base) }}</span>
    </p>
    <div class="versions" role="group" :aria-label="text.decisions(label)">
      <section v-for="version in comparison.versions" :key="version.side" class="version" :class="version.side">
        <span class="caption">{{ caption(version) }}</span>
        <span class="origin">{{ origin(version) }}</span>
        <p class="copy" :class="{ none: !version.text }">{{ shown(version.text) }}</p>
        <button
          type="button"
          class="button choice"
          :disabled="stale"
          :aria-label="text.choose(caption(version))"
          @click="emit('decide', version.side === 'kept' ? 'keep' : 'other')"
        >
          {{ version.side === 'kept' ? text.keep : text.take }}
        </button>
      </section>
    </div>
    <div v-if="draft !== undefined" class="combine">
      <input
        v-if="isTitle"
        type="text"
        class="combined"
        :value="draft"
        :maxlength="WORK_CONTEXT_LIMITS.title"
        :aria-label="text.combination"
        @input="store.setCombine(conflict.id, valueOf($event))"
      />
      <textarea
        v-else
        class="combined"
        :value="draft"
        rows="5"
        :maxlength="ENTRY_LIMITS.text"
        :aria-label="text.combination"
        @input="store.setCombine(conflict.id, valueOf($event))"
      />
      <WorkContextCombineActions
        :apply-text="text.applyCombination"
        :cancel-text="text.cancel"
        :disabled="stale || (isTitle && !draft.trim())"
        @apply="emit('decide', 'combined')"
        @cancel="cancel"
      />
    </div>
    <div class="actions">
      <button v-if="stale" type="button" class="button recompare" @click="recompare">{{ text.recompare }}</button>
      <button v-else-if="draft === undefined" type="button" class="button combine-open" @click="combine">
        {{ text.combine }}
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

.base {
  display: grid;
  gap: 2px;
  margin: 0;
}

.copy {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.copy.none {
  color: var(--muted);
}

/* Beide Fassungen gleich breit und gleich gewichtet. */
.versions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.version {
  display: grid;
  grid-template-rows: auto auto 1fr auto;
  gap: 4px;
  padding: 8px;
  border: 1px solid var(--line);
  border-radius: 6px;
}

.version .choice {
  justify-self: start;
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
  gap: 8px;
}

.actions:empty {
  display: none;
}

/* Im schmalen Feld stehen die Fassungen untereinander. */
@container (max-width: 520px) {
  .versions {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
