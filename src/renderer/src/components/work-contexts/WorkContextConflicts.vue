<script setup lang="ts">
/**
 * Die offenen Konflikte eines Arbeitsstands im Editor (M15, Ticket 55; Clickdummy 06): je Konflikt
 * der Vergleich (`WorkContextConflict.vue`), darüber die zuletzt abgelehnte Fassung mit
 * „Rückgängig“. Die übrigen Einträge darunter bleiben bearbeitbar. Nach einer Entscheidung geht der
 * Fokus zum nächsten Prüfschritt: nach Ablehnen auf „Rückgängig“, sonst zum nächsten Konflikt, ohne
 * weiteren zur Überschrift der Seite.
 */
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextConflictsStore } from '../../stores/work-context-conflicts'
import type { Choice, Conflict } from '../../work-contexts/conflicts'
import { entryLabel, focusHeading, focusIn as focusWithin, nearest } from '../../work-contexts/decisions'

import type { WorkContext } from '../../../../shared/work-contexts/model'
import WorkContextConflict from './WorkContextConflict.vue'

const props = defineProps<{ context: WorkContext }>()

const t = useMessages()
const text = computed(() => t.value.workContextConflicts)
const store = useWorkContextConflictsStore()
const root = useTemplateRef<HTMLElement>('root')

watch(
  () => props.context,
  (context) => void store.compare(context),
  { immediate: true }
)

const rejected = computed(() => (store.rejected?.context === props.context.id ? store.rejected : null))

function labelOf(conflict: Conflict): string {
  if (conflict.entryId === null) return text.value.titleLabel
  const entry = props.context.entries.find(({ id }) => id === conflict.entryId)
  const base = store.sources[props.context.id]?.bases[conflict.base]?.entries.find(({ id }) => id === conflict.entryId)
  const key = entry?.section ?? base?.section ?? ''
  return entryLabel(props.context.entries, entry, key, t.value.workContexts.editor)
}

const focusIn = (selector: string): boolean => focusWithin(root.value, selector)

/** Der nächste Prüfschritt: der Konflikt an Stelle `at` oder der letzte davor, ohne Konflikt die Überschrift. */
function focusNext(at: number, page: Element | null | undefined): void {
  const next = nearest(props.context.conflicts, at)
  const within = next && `[data-conflict-id="${next.id}"]`
  if (!within || !focusIn(`${within} .choice:not(:disabled), ${within} .recompare`)) focusHeading(page)
}

async function decide(conflict: Conflict, choice: Choice): Promise<void> {
  const at = props.context.conflicts.findIndex(({ id }) => id === conflict.id)
  // Der Abschnitt kann mit der letzten Entscheidung verschwinden; die Seite bleibt.
  const page = root.value?.closest('section.page')
  const outcome = await store.decide(props.context, conflict, choice, labelOf(conflict))
  // Gescheitert: Nichts verschwindet, der Fokus bleibt auf der Wahl.
  if (outcome === 'failed') return
  await nextTick()
  // Neu zu vergleichen; ist der Konflikt inzwischen anderswo entschieden, geht es mit dem nächsten weiter.
  if (outcome === 'stale' && focusIn(`[data-conflict-id="${conflict.id}"] .recompare`)) return
  if (outcome === 'done' && choice === 'keep' && focusIn('.undo')) return
  focusNext(at, page)
}

async function undo(): Promise<void> {
  const conflict = store.rejected?.conflict
  const page = root.value?.closest('section.page')
  const outcome = await store.undo()
  if (outcome === 'failed') return
  await nextTick()
  if (outcome === 'done' && focusIn(`[data-conflict-id="${conflict}"] .choice`)) return
  // Nicht mehr zurückzunehmen: „Rückgängig“ ist fort, der Fokus geht zum ersten offenen Konflikt.
  focusNext(0, page)
}
</script>

<template>
  <section
    v-if="context.conflicts.length || rejected"
    ref="root"
    class="conflicts"
    :aria-labelledby="`${context.id}-conflicts`"
  >
    <h2 :id="`${context.id}-conflicts`">{{ text.heading }}</h2>
    <p v-if="rejected" class="rejected">
      <span role="status">{{ text.states.rejected }} · {{ rejected.label }}</span>
      <button type="button" class="button small undo" @click="undo">{{ text.undo }}</button>
    </p>
    <WorkContextConflict
      v-for="conflict in context.conflicts"
      :key="conflict.id"
      :context="context"
      :conflict="conflict"
      :label="labelOf(conflict)"
      @decide="decide(conflict, $event)"
    />
  </section>
</template>

<style scoped>
.conflicts {
  display: grid;
  gap: 10px;
}

.conflicts h2 {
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
