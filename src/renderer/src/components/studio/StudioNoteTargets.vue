<script setup lang="ts">
/**
 * Die Ziele einer Rückmeldung im Editor, je Ziel mit dem Zustand als Wort
 * (design-studio/19, Clickdummy C05): „gefunden“, „verborgen“, „Vorschlag“,
 * „mehrdeutig“, „fehlt“. Einen Vorschlag übernimmt der Nutzer, bei
 * „mehrdeutig“ wählt er einen Kandidaten; beides speichert eine neue Revision.
 * Ohne Ergebnis für das Dokument des aktiven Tabs zeigt die Liste nichts.
 */
import { computed } from 'vue'
import type { TargetCandidate } from '../../../../shared/studio/reanchor'
import { roleWord } from '../../browser/marking'
import { useMessages } from '../../composables/use-i18n'
import { useStudioAnchoringStore } from '../../stores/studio-anchoring'
import { useStudioNotesStore } from '../../stores/studio-notes'
import { targetWord } from '../../studio/target-markers'
import StudioTargetCandidates from './StudioTargetCandidates.vue'

const props = defineProps<{ noteId: string }>()
const anchoring = useStudioAnchoringStore()
const notes = useStudioNotesStore()
const t = useMessages()

const words = computed(() => t.value.studio.notes)
const named = (role: string, name: string): string => {
  const word = roleWord(t.value.browser.marking.roles, role)
  return name ? words.value.editor.targetNamed(word, name) : word
}
const matches = computed(() => anchoring.matchesOf(props.noteId))
const rows = computed(() =>
  (notes.find(props.noteId)?.targets ?? []).map((target, index) => {
    const match = matches.value?.[index]
    const word = match ? targetWord(match) : undefined
    const label = named(target.role, target.name)
    const choose = (candidate: TargetCandidate) => ({ candidate, label: named(candidate.role, candidate.name) })
    return {
      index,
      label,
      word,
      text: word && words.value.anchor.target[word],
      // Ein Vorschlag auf einem verborgenen Element sagt beides (S13).
      hidden: match?.state === 'suggested' && match.hidden,
      suggestion: match?.state === 'suggested' ? match.candidates[0] : undefined,
      candidates: match?.state === 'ambiguous' ? match.candidates.map(choose) : []
    }
  })
)
const problem = computed(() => {
  const why = anchoring.problem
  if (!why) return undefined
  if (why === 'unavailable') return words.value.anchor.unavailable
  const reasons: Partial<Record<string, string>> = t.value.studio.reasons
  return reasons[why] ?? t.value.studio.reasons.other
})
</script>

<template>
  <section v-if="matches" class="note-targets" data-note-targets>
    <h3>{{ words.anchor.targets }}</h3>
    <ul class="targets">
      <li v-for="row in rows" :key="row.index" :data-target-state="row.word">
        <div class="line">
          <span class="name">{{ row.label }}</span>
          <span class="word" :class="row.word">{{ row.text }}</span>
          <span v-if="row.hidden" class="word">{{ words.anchor.target.hidden }}</span>
          <button
            v-if="row.suggestion"
            type="button"
            class="text-button action"
            :aria-label="words.anchor.acceptLabel(row.label)"
            :disabled="anchoring.assigning"
            data-accept
            @click="anchoring.assign(noteId, row.index, row.suggestion)"
          >
            {{ words.anchor.accept }}
          </button>
        </div>
        <StudioTargetCandidates
          v-if="row.candidates.length"
          :note-id="noteId"
          :index="row.index"
          :label="row.label"
          :candidates="row.candidates"
        />
      </li>
    </ul>
    <span v-if="problem" class="problem" role="alert">{{ problem }}</span>
  </section>
</template>

<style scoped>
.note-targets {
  display: grid;
  gap: 4px;
  font-size: var(--text-s);
}

h3 {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 400;
}

.targets {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.line {
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
  align-items: baseline;
}

.name {
  min-width: 0;
  overflow-wrap: anywhere;
}

.word {
  color: var(--muted);
}

/* Was den Nutzer braucht, steht kräftig; Amber und Blau bleiben dem Session-Status (N7). */
.word.ambiguous,
.word.missing,
.word.suggested {
  color: var(--text);
  font-weight: 600;
}

.action {
  color: var(--accent);
}

.problem {
  color: var(--text);
  font-weight: 600;
}
</style>
