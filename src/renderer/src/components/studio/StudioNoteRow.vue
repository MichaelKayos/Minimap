<script setup lang="ts">
/**
 * Eine Rückmeldung in der Spalte (design-studio/15, Clickdummy C10): Häkchen für
 * den Auftrag, Anzeigenummer, Kommentar in zwei Zeilen und darunter Status als
 * Wort, Ziel mit dem Zustand nach dem Wiederfinden (design-studio/19), Viewport und Revision. Klick und Enter öffnen den Editor; eine
 * neuere Fassung bleibt nur lesbar. „Zur Prüfung“ steht in Akzentfarbe, nie
 * Amber oder Blau (N7).
 */
import { computed } from 'vue'
import type { NoteEntry } from '../../../../shared/studio/note'
import { presetOf } from '../../browser/viewport'
import { useMessages } from '../../composables/use-i18n'
import { useStudioAnchoringStore } from '../../stores/studio-anchoring'
import { groupWord } from '../../studio/anchoring'

const props = defineProps<{
  note: NoteEntry
  no: string
  checked: boolean
  current: boolean
  saved: boolean
  replaced: boolean
  /** In einem wartenden oder gesendeten Auftrag (aus dem Zustelljournal, S5). */
  assigned?: boolean
  /** Zur Prüfung: die Prüfung als Wort oder „Keine Agentennotiz“; zugewiesen: der Ausgang des Laufs (N4, N11). */
  resultWord?: string | undefined
}>()
const emit = defineEmits<{ open: []; toggle: []; restoreMine: [] }>()
const t = useMessages()
const anchoring = useStudioAnchoringStore()

const words = computed(() => t.value.studio.notes)
const editable = computed(() => (props.note.kind === 'editable' ? props.note : undefined))
/** Ziel, Viewport und ab der zweiten Revision `rN`, mit Punkt getrennt. */
const details = computed(() => {
  const note = editable.value
  if (!note) return []
  const preset = presetOf(note.viewport)
  // Wie im Clickdummy das Wort des Presets („Desktop“), sonst die Größe.
  const size = preset
    ? t.value.browser.viewport[preset]
    : t.value.browser.viewport.size(note.viewport.width, note.viewport.height)
  const revision = note.revision > 1 ? words.value.revision(note.revision) : undefined
  return [target.value, anchor.value, size, revision].filter((detail): detail is string => !!detail)
})
/** Der Zustand der Ziele auf dem Dokument des aktiven Tabs, als Wort (design-studio/19). */
const anchor = computed(() => {
  const matches = editable.value && anchoring.matchesOf(editable.value.id)
  const word = matches && groupWord(matches)
  return word && words.value.anchor.group[word]
})
/** Status als Wort; in einem Auftrag statt „Offen“ „Zugewiesen“ (S5). */
const review = computed(() => {
  const note = editable.value
  if (!note) return undefined
  const assigned = props.assigned && note.review === 'open'
  return {
    word: assigned ? t.value.studio.handoff.assigned : words.value.review[note.review],
    // „zugewiesen“ leise wie im Clickdummy (`w-plain`), „offen“ kräftig, „zur Prüfung“ in Akzentfarbe (N7).
    class: { 'review-open': note.review === 'open' && !assigned, 'review-in-review': note.review === 'in-review' }
  }
})
/** Der Ausgang zur Prüfung oder des Laufs; nicht, solange „Gespeichert“ steht. */
const result = computed(() => (props.saved ? undefined : props.resultWord))
const target = computed(() => {
  const note = editable.value
  if (!note) return undefined
  if (note.area) return words.value.area
  return note.targets?.length ? words.value.targets(note.targets.length) : undefined
})

function keydown(event: KeyboardEvent): void {
  if (event.target !== event.currentTarget) return
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    emit('open')
  }
}
</script>

<template>
  <li
    class="note-row"
    :class="{ current, saved, 'read-only': !editable }"
    tabindex="0"
    data-note-row
    :data-id="note.id"
    @click="editable && emit('open')"
    @keydown="keydown"
  >
    <label class="check" @click.stop>
      <input
        type="checkbox"
        :checked="checked"
        :disabled="!editable"
        :aria-label="words.choose(no)"
        @change="emit('toggle')"
      />
    </label>
    <span class="no">{{ no }}</span>
    <p class="text">{{ note.comment }}</p>
    <span class="meta">
      <template v-if="review">
        <span v-if="saved" class="word">{{ words.saved }}</span>
        <span v-else class="word" :class="review.class" data-review>{{ review.word }}</span>
        <span v-if="result" class="word" data-result-word>{{ result }}</span>
        <span v-for="detail in details" :key="detail" class="detail">{{ detail }}</span>
      </template>
      <span v-else class="word">{{ words.newer }}</span>
    </span>
    <span v-if="replaced" class="meta replaced">
      <span class="word">{{ words.replaced }}</span>
      <button type="button" class="text-button action" @click.stop="emit('restoreMine')">
        {{ words.restoreMine }}
      </button>
    </span>
  </li>
</template>

<style scoped>
.note-row {
  display: grid;
  grid-template-columns: 28px 24px minmax(0, 1fr);
  align-items: start;
  padding: 5px 6px 5px 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.note-row:hover {
  background: var(--hover);
}

.note-row.current {
  background: var(--selected);
}

.note-row.saved {
  outline: 1px solid var(--line-accent);
}

.note-row.read-only {
  cursor: default;
}

.check {
  display: grid;
  place-items: center;
  height: 24px;
  cursor: pointer;
}

.check input {
  margin: 0;
}

.no {
  padding-top: 2px;
  color: var(--hidden);
  font: var(--text-s) var(--mono);
}

.text {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  font-size: var(--text-m);
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  grid-column: 3;
  gap: 0 8px;
  color: var(--muted);
  font-size: var(--text-s);
}

.detail::before {
  margin-inline-end: 8px;
  color: var(--hidden);
  content: '·';
}

.word {
  color: var(--muted);
}

/* N7: Status als Wort in Akzent- oder Neutralfarbe; Amber und Blau bleiben dem Session-Status. */
.review-open {
  color: var(--text);
  font-weight: 600;
}

.review-in-review {
  color: var(--accent);
  font-weight: 600;
}

.replaced .word {
  color: var(--text);
  font-weight: 600;
}

.action {
  color: var(--accent);
}
</style>
